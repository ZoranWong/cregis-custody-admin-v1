<template>
  <Teleport to="body">
    <div v-if="open" class="modal-layer" @click.self="emit('close')">
      <div
        class="modal-card"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="dialogId"
        :data-testid="testId"
      >
        <div class="modal-head">
          <div>
            <h3 :id="dialogId">{{ title }}</h3>
            <p v-if="description">{{ description }}</p>
          </div>
          <button class="btn btn-secondary btn-sm" :data-testid="closeTestId" type="button" @click="emit('close')">Close</button>
        </div>
        <div class="modal-body">
          <slot />
        </div>
        <div v-if="showFooter" class="modal-foot">
          <slot name="footer">
            <button class="btn btn-secondary" :data-testid="cancelTestId" type="button" :disabled="submitting" @click="emit('close')">{{ cancelLabel }}</button>
            <button
              v-if="confirmLabel"
              class="btn"
              :class="confirmClass"
              type="button"
              :data-testid="confirmTestId"
              :disabled="confirmDisabled || submitting"
              @click="emit('confirm')"
            >
              {{ submitting ? submittingLabel : confirmLabel }}
            </button>
          </slot>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(defineProps<{
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: "primary" | "secondary" | "danger";
  confirmDisabled?: boolean;
  submitting?: boolean;
  submittingLabel?: string;
  showFooter?: boolean;
  testId?: string;
  confirmTestId?: string;
  closeTestId?: string;
  cancelTestId?: string;
}>(), {
  description: "",
  confirmLabel: "Confirm",
  cancelLabel: "Cancel",
  confirmTone: "primary",
  confirmDisabled: false,
  submitting: false,
  submittingLabel: "Working...",
  showFooter: true,
  testId: undefined,
  confirmTestId: undefined,
  closeTestId: undefined,
  cancelTestId: undefined
});

const emit = defineEmits<{
  close: [];
  confirm: [];
}>();

const dialogId = computed(() => `dialog-${props.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
const confirmClass = computed(() => {
  if (props.confirmTone === "danger") {
    return "btn-danger";
  }
  if (props.confirmTone === "secondary") {
    return "btn-secondary";
  }
  return "btn-primary";
});
</script>
