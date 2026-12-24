import { describe, expect, it } from 'vitest';
import Player from '../player.js';
import { EXPECTED_COMBAT_STATS, TALISMAN_PLAYER_DTO } from './fixtures/talismanPlayer.js';

describe('腰带与符石的战斗属性', () => {
  it('与游戏内同一套装备显示的数值一致', () => {
    const player = Player.createFromDTO(TALISMAN_PLAYER_DTO);
    player.updateCombatDetails();
    // 游戏给出的是「只算装备与符石」的数值，因此对照不含等级与增益的基准快照。
    const combatStats = player.baseCombatStats;
    for (const [stat, expected] of Object.entries(EXPECTED_COMBAT_STATS)) {
      expect(combatStats[stat], stat).toBeCloseTo(expected, 5);
    }
  });

  it('没有腰带时符石不生效', () => {
    const { '/equipment_types/belt': unusedBelt, ...equipment } = TALISMAN_PLAYER_DTO.equipment;
    const player = Player.createFromDTO({ ...TALISMAN_PLAYER_DTO, equipment });
    player.updateCombatDetails();
    expect(unusedBelt).toBeTruthy();
    expect(player.combatDetails.combatStats.echo).toBe(0);
    expect(player.combatDetails.combatStats.fortify).toBe(0);
  });
});
