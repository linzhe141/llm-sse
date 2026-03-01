<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { Workflow } from './workflow'
import ContentGroup from './ContentGroup.vue'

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

const workflow = new Workflow()

const rawNodes = ref<RawNode[]>([])
const expandedNodes = ref<Set<string>>(new Set())
const isLoading = ref(false)
const containerRef = ref<HTMLDivElement | null>(null)

/**
 * 自动滚动到底部
 */
watch(
  () => rawNodes.value,
  () => {
    nextTick(() => {
      if (containerRef.value) {
        // containerRef.value.scrollTop = containerRef.value.scrollHeight;
      }
    })
  },
  { deep: true }
)

const handleRunAgent = () => {
  isLoading.value = true
  rawNodes.value = []
  expandedNodes.value = new Set()
  workflow.start((setter) => {
    rawNodes.value = setter(rawNodes.value)
    isLoading.value = false
  })
}

const toggleNodeExpand = (nodeId: string) => {
  const newSet = new Set(expandedNodes.value)
  newSet.has(nodeId) ? newSet.delete(nodeId) : newSet.add(nodeId)
  expandedNodes.value = newSet
}

/**
 * 将连续的 delta 节点分组，保持原始顺序
 * 相邻的 output_content_delta 会被合并为一个分组
 */
const groupedNodes = computed(() => {
  const groups: GroupedNode[] = []
  let contentGroup: RawNode[] = []
  let groupIndex = 0

  rawNodes.value.forEach((node) => {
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
})
</script>

<template>
  <div class="flex h-screen flex-col bg-white">
    <!-- Header -->
    <div class="border-b border-gray-200 bg-white px-6 py-4">
      <div class="mx-auto flex max-w-4xl items-center justify-between">
        <h1 class="text-xl font-semibold text-gray-900">AI Report</h1>
        <button
          @click="handleRunAgent"
          :disabled="isLoading"
          class="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span v-if="isLoading" class="flex items-center gap-2"> Running... </span>
          <span v-else>Run Agent</span>
        </button>
      </div>
    </div>

    <!-- Main Content -->
    <div class="h-0 flex-1 overflow-y-auto" ref="containerRef">
      <div class="mx-auto max-w-4xl px-6 py-8">
        <div v-if="rawNodes.length === 0 && !isLoading" class="py-16 text-center">
          <p class="text-base text-gray-400">Click "Run Agent" to generate a report</p>
        </div>

        <!-- Stream Content - Mixed Report and Agent Nodes -->
        <div v-if="rawNodes.length > 0" class="rounded-xl border border-gray-200 bg-gray-50 p-8">
          <ContentGroup
            v-for="group in groupedNodes"
            :key="group.id"
            :group="group"
            :expanded-nodes="expandedNodes"
            @toggle-expand="toggleNodeExpand"
          />
        </div>

        <!-- Loading State -->
        <div
          v-if="isLoading && rawNodes.length > 0"
          class="mt-4 flex items-center gap-3 text-sm text-gray-500"
        >
          <Loader class="h-4 w-4 animate-spin" />
          Agent is thinking...
        </div>

        <!-- Bottom Padding -->
        <div class="h-8" />
      </div>
    </div>
  </div>
</template>
