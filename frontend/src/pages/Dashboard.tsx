import { BookOpen } from 'lucide-react'

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          Developer tools
        </h1>

        <p className="text-slate-400 mt-2">
          Explore and understand software repositories.
        </p>
      </div>

      <section className="panel max-w-xl">
        <BookOpen className="w-8 h-8 text-blue-400 mb-4" />

        <h2 className="text-lg font-semibold">
          Developer Onboarding
        </h2>

        <p className="text-slate-400 mt-2">
          Generate a structured introduction to an
          unfamiliar GitHub repository.
        </p>

        <p className="text-sm text-slate-500 mt-4">
          Under development — Sprint 3
        </p>
      </section>
    </div>
  )
}