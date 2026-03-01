import { useState, useEffect, useRef, useMemo } from 'react'
import { Workflow } from './workflow'
import { ChevronDown, Loader } from 'lucide-react'

const workflow = new Workflow()

function App() {
  const [rawNodes, setRawNodes] = useState<any[]>([])
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  /**
   * 自动滚动到底部
   */
  useEffect(() => {
    if (containerRef.current) {
      setTimeout(() => {
        containerRef.current!.scrollTop = containerRef.current!.scrollHeight
      }, 0)
    }
  }, [rawNodes])

  const handleRunAgent = () => {
    setIsLoading(true)
    setRawNodes([])
    setExpandedNodes(new Set())
    workflow.start((nodes) => {
      setRawNodes(nodes)
      setIsLoading(false)
    })
  }

  const toggleNodeExpand = (nodeId: string) => {
    setExpandedNodes((prev) => {
      const newSet = new Set(prev)
      newSet.has(nodeId) ? newSet.delete(nodeId) : newSet.add(nodeId)
      return newSet
    })
  }

  const formatNodeType = (type: string) => {
    const typeMap: Record<string, string> = {
      tool_call: 'Tool Call',
      tool_result: 'Tool Result',
      agent_thinking: 'Agent Thinking',
      output_content_delta: 'Output',
    }
    return typeMap[type] || type
  }

  /**
   * 将连续的 delta 节点分组，保持原始顺序
   * 相邻的 output_content_delta 会被合并为一个分组
   */
  const groupedNodes = useMemo(() => {
    const groups: Array<{
      type: 'content' | 'node'
      nodes: any[]
      content?: string
      id: string
    }> = []

    let contentGroup: any[] = []
    let groupIndex = 0

    rawNodes.forEach((node) => {
      if (node.type === 'output_content_delta') {
        contentGroup.push(node)
      } else {
        // 遇到非 content 节点，先保存之前的 content 分组
        if (contentGroup.length > 0) {
          groups.push({
            type: 'content',
            nodes: contentGroup,
            content: contentGroup.map((n) => n.data.content).join(''),
            id: `content-group-${groupIndex++}`,
          })
          contentGroup = []
        }
        // 然后添加当前节点
        groups.push({
          type: 'node',
          nodes: [node],
          id: node.id,
        })
      }
    })

    // 处理最后的 content 分组
    if (contentGroup.length > 0) {
      groups.push({
        type: 'content',
        nodes: contentGroup,
        content: contentGroup.map((n) => n.data.content).join(''),
        id: `content-group-${groupIndex}`,
      })
    }

    return groups
  }, [rawNodes])

  /**
   * 渲染分组后的节点
   */
  const renderGroup = (group: any) => {
    // 报告内容分组 - 多个 delta chunks 会被累积到一起渲染
    if (group.type === 'content') {
      return (
        <div
          key={group.id}
          className='text-base leading-relaxed font-light whitespace-pre-wrap text-gray-900'
        >
          {group.content}
        </div>
      )
    }

    // 其他节点渲染为可折叠的调试信息
    const node = group.nodes[0]
    return (
      <div key={node.id} className='my-3'>
        <button
          onClick={() => toggleNodeExpand(node.id)}
          className='flex w-full items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-2 text-left transition-colors hover:bg-gray-50'
        >
          <ChevronDown
            className={`h-4 w-4 flex-shrink-0 text-gray-400 transition-transform ${
              expandedNodes.has(node.id) ? 'rotate-180' : ''
            }`}
          />
          <div className='flex min-w-0 flex-1 items-center gap-2'>
            <span className='rounded bg-gray-100 px-2 py-1 text-xs font-medium whitespace-nowrap text-gray-500'>
              {formatNodeType(node.type)}
            </span>
            <span className='text-xs whitespace-nowrap text-gray-400'>
              {new Date(node.timestamp).toLocaleTimeString()}
            </span>
          </div>
        </button>

        {expandedNodes.has(node.id) && (
          <div className='mt-2 ml-4 rounded-lg border border-gray-200 bg-gray-50 p-4'>
            <pre className='overflow-x-hidden font-mono text-xs break-words whitespace-pre-wrap text-gray-700'>
              {JSON.stringify(node.data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className='flex h-screen flex-col bg-white'>
      {/* Header */}
      <div className='border-b border-gray-200 bg-white px-6 py-4'>
        <div className='mx-auto flex max-w-4xl items-center justify-between'>
          <h1 className='text-xl font-semibold text-gray-900'>AI Report</h1>
          <button
            onClick={handleRunAgent}
            disabled={isLoading}
            className='rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50'
          >
            {isLoading ? (
              <span className='flex items-center gap-2'>
                <Loader className='h-4 w-4 animate-spin' />
                Running...
              </span>
            ) : (
              'Run Agent'
            )}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className='flex-1 overflow-y-auto' ref={containerRef}>
        <div className='mx-auto max-w-4xl px-6 py-8'>
          {rawNodes.length === 0 && !isLoading && (
            <div className='py-16 text-center'>
              <p className='text-base text-gray-400'>Click "Run Agent" to generate a report</p>
            </div>
          )}

          {/* Stream Content - Mixed Report and Agent Nodes */}
          {rawNodes.length > 0 && (
            <div className='rounded-xl border border-gray-200 bg-gray-50 p-8'>
              {groupedNodes.map((group) => renderGroup(group))}
            </div>
          )}

          {/* Loading State */}
          {isLoading && rawNodes.length > 0 && (
            <div className='mt-4 flex items-center gap-3 text-sm text-gray-500'>
              <Loader className='h-4 w-4 animate-spin' />
              Agent is thinking...
            </div>
          )}

          {/* Bottom Padding */}
          <div className='h-8' />
        </div>
      </div>
    </div>
  )
}

export default App
