<script setup lang="ts">
import { computed } from 'vue'
import { MarkdownRenderer } from './MarkdownRenderer'

interface RawNode {
  id: string
  type: string
  timestamp: string
  data: any
}

interface GroupedNode {
  type: 'content' | 'node'
  nodes: RawNode[]
  content?: string
  id: string
}

const emit = defineEmits<{
  'toggle-expand': [nodeId: string]
}>()

const props = defineProps<{
  group: GroupedNode
  expandedNodes: Set<string>
}>()

const node = computed(() => props.group.nodes[0])

const formatNodeType = (type: string): string => {
  const typeMap: Record<string, string> = {
    tool_call: 'Tool Call',
    tool_result: 'Tool Result',
    agent_thinking: 'Agent Thinking',
    output_content_delta: 'Output',
  }
  return typeMap[type] || type
}
</script>

<template>
  <!-- Content Group - 报告内容 -->
  <div v-if="group.type === 'content'" class="prose prose-sm font-light text-gray-900">
    <MarkdownRenderer :source="group.content ?? ''" theme="light"></MarkdownRenderer>
  </div>

  <!-- Node Group - 可折叠的调试信息 -->
  <div v-else class="my-3">
    <button
      @click="emit('toggle-expand', node.id)"
      class="flex w-full items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-2 text-left transition-colors hover:bg-gray-50"
    >
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <span
          class="rounded bg-gray-100 px-2 py-1 text-xs font-medium whitespace-nowrap text-gray-500"
        >
          {{ formatNodeType(node.type) }}
        </span>
        <span class="text-xs whitespace-nowrap text-gray-400">
          {{ new Date(node.timestamp).toLocaleTimeString() }}
        </span>
      </div>
    </button>

    <div
      v-if="expandedNodes.has(node.id)"
      class="mt-2 ml-4 rounded-lg border border-gray-200 bg-gray-50 p-4"
    >
      <pre
        class="overflow-x-hidden font-mono text-xs wrap-break-word whitespace-pre-wrap text-gray-700"
        >{{ JSON.stringify(node.data, null, 2) }}</pre
      >
    </div>
  </div>
</template>
