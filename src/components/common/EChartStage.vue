<template>
  <div ref="container" class="chart-stage" :style="{ height }"></div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { BarChart, LineChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import { init, use } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";

use([BarChart, LineChart, GridComponent, LegendComponent, TooltipComponent, SVGRenderer]);

type ECharts = ReturnType<typeof init>;

const props = withDefaults(defineProps<{
  option: object;
  height?: string;
}>(), {
  height: "300px"
});

const container = ref<HTMLDivElement | null>(null);
const instance = shallowRef<ECharts | null>(null);

function renderChart(): void {
  if (!container.value) {
    return;
  }
  if (!instance.value) {
    instance.value = init(container.value, undefined, { renderer: "svg" });
  }
  instance.value.setOption(props.option as never, true);
  instance.value.resize();
}

function handleResize(): void {
  instance.value?.resize();
}

onMounted(async () => {
  await nextTick();
  renderChart();
  window.addEventListener("resize", handleResize);
});

watch(
  () => props.option,
  async () => {
    await nextTick();
    renderChart();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize);
  instance.value?.dispose();
  instance.value = null;
});
</script>
