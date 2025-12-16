import { AGUIProvider, type BaseEvent } from '@/agui'
import { Chat } from '@/agui/ui'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: App,
})

function App() {
  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">
            AG-UI React Demo
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            A demo showcasing the AG-UI React client library connected to a
            Python backend with proverbs and weather tools.
          </p>
        </header>

        {/* Chat Container */}
        <AGUIProvider
          endpoint="http://localhost:8000"
          onEvent={(event: BaseEvent) => {
            console.log('[AG-UI Event]', event.type, event)
          }}
        >
          <div className="space-y-6">
            {/* Main Chat */}
            <Chat
              className="h-[600px] shadow-lg"
              title="Proverbs Assistant"
              subtitle="Ask me to manage proverbs or check the weather"
              placeholder="Try: 'Add a proverb about patience' or 'What's the weather in Tokyo?'"
            />

            {/* Usage Tips */}
            <div className="bg-card border border-border rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold text-foreground mb-3">
                💡 Things to try:
              </h3>
              <div className="grid md:grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <h4 className="font-medium text-foreground">
                    📜 Proverbs Commands
                  </h4>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>"Add a proverb about perseverance"</li>
                    <li>"Add 3 proverbs about wisdom"</li>
                    <li>"Remove the first proverb"</li>
                    <li>"Show me all the proverbs"</li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <h4 className="font-medium text-foreground">
                    🌤️ Weather Commands
                  </h4>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>"What's the weather in Tokyo?"</li>
                    <li>"Is it raining in London?"</li>
                    <li>"How's the weather today?"</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Backend Info */}
            <div className="text-center text-sm text-muted-foreground">
              <p>
                Connected to{' '}
                <code className="bg-muted px-1.5 py-0.5 rounded text-xs">
                  http://localhost:8000
                </code>
              </p>
              <p className="mt-1">
                Make sure the Python backend is running:{' '}
                <code className="bg-muted px-1.5 py-0.5 rounded text-xs">
                  cd agent && uv run main.py
                </code>
              </p>
            </div>
          </div>
        </AGUIProvider>
      </div>
    </div>
  )
}
