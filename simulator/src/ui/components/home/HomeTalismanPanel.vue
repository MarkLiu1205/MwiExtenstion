<template>
  <div class="surface-panel" data-talisman-panel>
    <h2 class="mb-1 font-heading text-lg font-semibold text-primary">
      {{ getOfficialGameText('talismansPanel', 'title', 'Talismans') }}
    </h2>
    <p v-if="unlockedSlotCount === 0" class="mb-3 text-xs text-muted-foreground">
      {{ getOfficialGameText('talismansPanel', 'beltHint', 'Equip a belt to unlock talisman slots.') }}
    </p>
    <div class="grid gap-3 md:grid-cols-3">
      <div
        v-for="(talisman, slotIndex) in activePlayer.talismans"
        :key="slotIndex"
        :class="[
          'rounded-md border p-3',
          talismanSlotChangedFlags[slotIndex] ? 'border-primary/40 bg-primary/10' : 'border-border',
        ]"
        :data-talisman-slot="slotIndex"
      >
        <p class="control-label">{{ slotLabel(slotIndex) }}</p>
        <p v-if="unlockedSlotCount > 0 && isSlotLocked(slotIndex)" class="mb-2 text-xs text-muted-foreground">
          {{ t('common:vue.home.talismans.locked', 'The equipped belt does not unlock this slot') }}
        </p>
        <div class="space-y-2">
          <div
            v-for="(modifier, modifierIndex) in talisman.modifiers"
            :key="modifierIndex"
            class="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-2"
          >
            <SearchCombobox
              :model-value="modifier.modifierHrid"
              :options="modifierOptionsBySlot[slotIndex][modifierIndex]"
              :placeholder="t('common:vue.common.searchOptions', 'Search options')"
              :aria-label="modifierLabel(slotIndex, modifierIndex)"
              :empty-label="t('common:vue.common.noResults', 'No results')"
              :open-label="t('common:vue.common.openOptions', 'Open options')"
              :disabled="isSlotLocked(slotIndex)"
              @update:model-value="setModifier(slotIndex, modifierIndex, $event)"
            />
            <select
              v-model.number="modifier.grade"
              class="control-input"
              :disabled="isSlotLocked(slotIndex) || !modifier.modifierHrid"
              :aria-label="`${modifierLabel(slotIndex, modifierIndex)} ${t('common:vue.home.talismans.grade', 'Grade')}`"
            >
              <option v-for="grade in TALISMAN_MAX_GRADE" :key="grade" :value="grade">G{{ grade }}</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import {
  combatTalismanModifiers,
  getBeltTalismanSlotCount,
  isSpecialTalismanModifier,
  TALISMAN_MAX_GRADE,
} from '../../../shared/talismans.js';
import { useHomeBuildComparison } from '../../composables/useHomeBuildComparison.js';
import { useGameDataText } from '../../composables/useGameDataText.js';
import { useI18nText } from '../../composables/useI18nText.js';
import { SearchCombobox } from '../ui/combobox/index.js';

const { t } = useI18nText();
const { getOfficialGameText, getTalismanModifierName } = useGameDataText();
const { activePlayer, talismanSlotChangedFlags } = useHomeBuildComparison();

const unlockedSlotCount = computed(() => getBeltTalismanSlotCount(activePlayer.value?.equipment?.belt?.itemHrid));
const modifierOptions = computed(() =>
  combatTalismanModifiers.map(({ hrid }) => ({
    value: hrid,
    label: `${isSpecialTalismanModifier(hrid) ? '✦ ' : ''}${getTalismanModifierName(hrid)}`,
  })),
);
// 同一颗符石不能有两条相同词条：下拉里去掉其他词条已选的项目。
const modifierOptionsBySlot = computed(() =>
  (activePlayer.value?.talismans ?? []).map((talisman) =>
    talisman.modifiers.map((modifier) => buildModifierOptions(talisman, modifier.modifierHrid)),
  ),
);

function buildModifierOptions(talisman, currentModifierHrid) {
  const usedModifierHrids = new Set(talisman.modifiers.map((modifier) => modifier.modifierHrid));
  return [
    { value: '', label: t('common:vue.common.none', 'None') },
    ...modifierOptions.value.filter(
      (option) => option.value === currentModifierHrid || !usedModifierHrids.has(option.value),
    ),
  ];
}

function isSlotLocked(slotIndex) {
  return slotIndex >= unlockedSlotCount.value;
}

function slotLabel(slotIndex) {
  return t('common:vue.home.talismans.slot', 'Talisman {{index}}', { index: slotIndex + 1 });
}

function modifierLabel(slotIndex, modifierIndex) {
  const label = t('common:vue.home.talismans.modifier', 'Modifier {{index}}', { index: modifierIndex + 1 });
  return `${slotLabel(slotIndex)} ${label}`;
}

function setModifier(slotIndex, modifierIndex, modifierHrid) {
  const modifier = activePlayer.value.talismans[slotIndex].modifiers[modifierIndex];
  modifier.modifierHrid = String(modifierHrid || '');
  if (!modifier.modifierHrid) {
    modifier.grade = 1;
  }
}
</script>
