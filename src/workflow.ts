async function* callLLM(data: Record<string, any>) {
  const res = await fetch('http://localhost:3001/api/llm/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })
  const reader = res.body?.getReader()
  const decoder = new TextDecoder()
  while (true) {
    const { done, value } = await reader!.read()

    if (done) {
      break
    }
    const chunk = decoder.decode(value)
    const lines = chunk.split('\n').filter((line) => line.trim() !== '')
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        yield JSON.parse(line.replace('data: ', ''))
      }
    }
  }
}
export type WorkflowState = 'user-input' | 'call-llm' | 'call-tools' | 'finish'
export type NextStep = {
  state: WorkflowState
  payload?: Record<string, any>
}
export class Workflow {
  state: WorkflowState = 'finish'

  setNodes: (nodes: any) => void = () => {}
  async start(setNodes?: (nodes: any) => void) {
    this.setNodes = setNodes || this.setNodes
    this.state = 'user-input'
    await this.run()
  }

  async run(payload?: Record<string, any>) {
    while (true) {
      const nextStep = await this.runStep(payload)
      this.state = nextStep.state
      if (this.state === 'finish') {
        break
      }
      payload = nextStep.payload
    }
  }

  async runStep(payload?: Record<string, any>): Promise<NextStep> {
    switch (this.state) {
      case 'user-input': {
        return this.stateUserInput()
      }
      case 'call-llm': {
        return this.stateCallLLM(payload!)
      }
      case 'call-tools': {
        return { state: 'call-llm' }
      }
      default:
        throw new Error(`Unknown state: ${this.state}`)
    }
  }

  async stateUserInput(): Promise<NextStep> {
    return {
      state: 'call-llm',
      payload: {
        logId: '12345',
        stage: 'first',
      },
    }
  }

  async stateCallLLM(payload: Record<string, any>): Promise<NextStep> {
    for await (const chunk of callLLM(payload)) {
      console.log(chunk)
      this.setNodes((nodes: any) => [...nodes, chunk])
    }
    if (payload.stage === 'first') {
      return {
        state: 'call-llm',
        payload: { logId: payload.logId, stage: 'final' },
      }
    } else {
      return {
        state: 'finish',
      }
    }
  }
}
