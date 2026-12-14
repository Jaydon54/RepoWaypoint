import { useMemo, useState } from "react";

import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  File,
  Folder,
  FolderOpen,
} from "lucide-react";

import type { DirectoryEntry } from "../types/reports";


interface TreeNode {
  name: string;
  path: string;
  type: "tree" | "blob";
  children: TreeNode[];
}


interface Props {
  entries: DirectoryEntry[];
  truncated: boolean;
  repositoryUrl: string;
  commitSha: string;
}

function buildTree(entries: DirectoryEntry[]): TreeNode[] {
  const root: TreeNode[] = [];

  const nodes = new Map<string, TreeNode>();

  for (const entry of entries) {
    const parts = entry.path.split("/");

    let children = root;
    let currentPath = "";

    parts.forEach((part, index) => {
      currentPath = currentPath
        ? `${currentPath}/${part}`
        : part;

      const isLast = index === parts.length - 1;

      let node = nodes.get(currentPath);

      if (!node) {
        node = {
          name: part,
          path: currentPath,
          type: isLast ? entry.type : "tree",
          children: [],
        };

        nodes.set(currentPath, node);
        children.push(node);
      }

      children = node.children;
    });
  }

  function sortNodes(items: TreeNode[]) {
    items.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === "tree" ? -1 : 1;
      }

      return a.name.localeCompare(b.name);
    });

    items.forEach((node) => sortNodes(node.children));
  }

  sortNodes(root);

  return root;
}

function collectFolders(nodes: TreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.type === "tree"
      ? [node.path, ...collectFolders(node.children)]
      : [],
  );
}


function getFirstLevelFolders(nodes: TreeNode[]): string[] {
  return nodes
    .filter((node) => node.type === "tree")
    .map((node) => node.path);
}


function getNodeUrl(
  repositoryUrl: string,
  commitSha: string,
  node: TreeNode,
): string {
  const encodedPath = node.path
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  return `${repositoryUrl}/${node.type}/${encodeURIComponent(
    commitSha,
  )}/${encodedPath}`;
}

function TreeRow({
  node,
  depth,
  expanded,
  toggleFolder,
  repositoryUrl,
  commitSha,
}: {
  node: TreeNode;
  depth: number;
  expanded: Set<string>;
  toggleFolder: (path: string) => void;
  repositoryUrl: string;
  commitSha: string;
}) {
  const isFolder = node.type === "tree";
  const isExpanded = expanded.has(node.path);
  const hasChildren = node.children.length > 0;

  const url = getNodeUrl(
    repositoryUrl,
    commitSha,
    node,
  );

  return (
    <div>
      <div
        className="group flex min-w-0 items-center gap-2 rounded-md py-1.5 pr-2 text-sm hover:bg-slate-800/70"
        style={{
          paddingLeft: `${8 + depth * 20}px`,
        }}
      >
        {isFolder ? (
          <button
            type="button"
            onClick={() => toggleFolder(node.path)}
            aria-expanded={isExpanded}
            disabled={!hasChildren}
            title={
              hasChildren
                ? undefined
                : "No child entries included in this report"
            }
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            {isExpanded && hasChildren ? (
              <ChevronDown
                size={14}
                className="shrink-0 text-slate-400"
              />
            ) : (
              <ChevronRight
                size={14}
                className={`shrink-0 ${
                  hasChildren
                    ? "text-slate-400"
                    : "text-slate-700"
                }`}
              />
            )}

            {isExpanded && hasChildren ? (
              <FolderOpen
                size={17}
                className="shrink-0 text-blue-400"
              />
            ) : (
              <Folder
                size={17}
                className="shrink-0 text-blue-400"
              />
            )}

            <span className="break-all font-mono text-xs text-slate-200">
              {node.name}
            </span>
          </button>
        ) : (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-w-0 flex-1 items-center gap-2 text-slate-300 hover:text-blue-300"
          >
            <span className="w-3.5 shrink-0" />

            <File
              size={16}
              className="shrink-0 text-slate-500"
            />

            <span className="break-all font-mono text-xs">
              {node.name}
            </span>
          </a>
        )}

        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${node.path} on GitHub`}
          title="Open on GitHub"
          className="shrink-0 text-slate-500 hover:text-blue-400"
        >
          <ExternalLink size={13} />
        </a>
      </div>

      {isFolder && isExpanded && hasChildren && (
        <div>
          {node.children.map((child) => (
            <TreeRow
              key={child.path}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              toggleFolder={toggleFolder}
              repositoryUrl={repositoryUrl}
              commitSha={commitSha}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function RepositoryTree({
  entries,
  truncated,
  repositoryUrl,
  commitSha,
}: Props) {
  const tree = useMemo(
    () => buildTree(entries),
    [entries],
  );

  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(),
  );

  function toggleFolder(path: string) {
    setExpanded((previous) => {
      const next = new Set(previous);

      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }

      return next;
    });
  }

  if (entries.length === 0) {
    return (
      <p className="text-sm text-slate-400">
        No directory information available.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="secondary-button"
          onClick={() =>
            setExpanded(
              new Set(getFirstLevelFolders(tree)),
            )
          }
        >
          First level
        </button>

        <button
          type="button"
          className="secondary-button"
          onClick={() =>
            setExpanded(new Set(collectFolders(tree)))
          }
        >
          Expand all
        </button>

        <button
          type="button"
          className="secondary-button"
          onClick={() => setExpanded(new Set())}
        >
          Collapse all
        </button>

        <span className="ml-auto text-xs text-slate-500">
          {entries.length.toLocaleString()} entries
        </span>
      </div>

      <div className="max-h-[32rem] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-2">
        {tree.map((node) => (
          <TreeRow
            key={node.path}
            node={node}
            depth={0}
            expanded={expanded}
            toggleFolder={toggleFolder}
            repositoryUrl={repositoryUrl}
            commitSha={commitSha}
          />
        ))}
      </div>

      {truncated && (
        <p className="text-xs text-amber-300">
          This directory overview is partial.
          Additional files or directories were omitted.
          View the repository on GitHub for its complete
          structure.
        </p>
      )}
    </div>
  );
}