//! 2026-12-24 改版战斗规则的原生测试（主循环部分）。
//! 单次攻击的公式（终结、惩击、破碎……）在 `combat_utilities.rs` 的测试里。

use super::*;
use crate::ability::{Ability, AbilityEffect};
use crate::buff::Buff;

const PLAYER: &str = "/p/0";
const SECOND_PLAYER: &str = "/p/1";

/// 每下必中、固定打出最大伤害（必暴击、暴伤 0），方便直接比较数字。
fn unit_spec(hrid: &str, is_player: bool, extra_stats: &[(&str, f64)]) -> UnitSpec {
    let mut combat_stats = vec![
        ("attackInterval".to_string(), 1_000_000_000.0),
        ("smashAccuracy".to_string(), 1.0e9),
        ("criticalRate".to_string(), 1.0),
        ("maxHitpoints".to_string(), 100_000.0),
        ("maxManapoints".to_string(), 100_000.0),
        ("tenacity".to_string(), 0.0),
    ];
    combat_stats.extend(extra_stats.iter().map(|(name, value)| (name.to_string(), *value)));
    UnitSpec {
        hrid: hrid.to_string(),
        is_player,
        levels: Some(LevelsSpec {
            stamina_level: Some(100.0),
            intelligence_level: Some(100.0),
            attack_level: Some(100.0),
            melee_level: Some(100.0),
            defense_level: Some(100.0),
            ..Default::default()
        }),
        combat_stats,
        ..Default::default()
    }
}

fn damage_effect() -> AbilityEffect {
    AbilityEffect {
        target_type: intern_hrid("enemy"),
        effect_type: Hrid::EFFECT_DAMAGE,
        combat_style_hrid: Some(Hrid::COMBAT_STYLE_SMASH),
        damage_type: Some(Hrid::DAMAGE_TYPE_PHYSICAL),
        damage_flat: 0.0,
        damage_ratio: 1.0,
        bonus_accuracy_ratio: 0.0,
        armor_damage_ratio: 0.0,
        overall_resistance_damage_ratio: 0.0,
        damage_over_time_ratio: Some(0.0),
        damage_over_time_duration: Some(0.0),
        hp_drain_ratio: Some(0.0),
        pierce_chance: Some(0.0),
        blind_chance: Some(0.0),
        blind_duration: Some(0.0),
        silence_chance: Some(0.0),
        silence_duration: Some(0.0),
        stun_chance: Some(0.0),
        stun_duration: Some(0.0),
        spend_hp_ratio: Some(0.0),
        buffs: vec![],
    }
}

fn ability(ability_effects: Vec<AbilityEffect>, is_charged: bool) -> Ability {
    Ability {
        hrid: intern_hrid("/abilities/rule_test"),
        level: 1.0,
        mana_cost: 0.0,
        cooldown_duration: 10.0 * ONE_SECOND,
        cast_duration: 5.0 * ONE_SECOND,
        is_special_ability: false,
        is_charged,
        ability_effects,
        triggers: vec![],
        last_used: crate::ability::default_last_used(),
    }
}

/// 开好第一波、清空事件队列的战场：两名玩家对一名敌人。
fn start_battle(player: UnitSpec, enemy: UnitSpec) -> (CombatSimulator, UnitId, UnitId) {
    let options = SimulatorOptions {
        seed: 42,
        simulation_time_limit: 1.0e12,
        trace_limit: 64,
        max_result_calls: 4096,
        zone_present: true,
        encounter_specs: vec![vec![enemy]],
        ..Default::default()
    };
    let mut simulator = CombatSimulator::new(options);
    simulator.add_player(&player).expect("player builds");
    simulator.add_player(&unit_spec(SECOND_PLAYER, true, &[])).expect("second player builds");
    simulator.reset();
    let id = simulator.take_event_id();
    simulator.queue.add_event(SimEvent::CombatStart { time: 0.0, id });
    let event = simulator.queue.get_next_event().expect("combat start queued");
    simulator.process_event(event).expect("combat start processes");
    let player_id = simulator.players[0];
    let enemy_id = simulator.enemies.as_ref().expect("enemies spawned")[0];
    simulator.queue.clear();
    simulator.tally.calls.clear();
    (simulator, player_id, enemy_id)
}

fn attack_damages(simulator: &CombatSimulator) -> Vec<f64> {
    simulator
        .tally
        .calls
        .iter()
        .filter(|call| call.method == "addAttack")
        .filter_map(|call| call.args.last().and_then(Value::as_f64))
        .collect()
}

fn has_event(simulator: &CombatSimulator, event_type: Hrid, source: UnitId) -> bool {
    simulator
        .queue
        .get_matching(|event| event.event_type() == event_type && event.source() == Some(source as u64))
        .is_some()
}

#[test]
fn parry_heals_the_ally_with_the_lowest_hitpoints_ratio() {
    let (mut simulator, parry_player, _) = start_battle(unit_spec(PLAYER, true, &[]), unit_spec("/e/0", false, &[]));
    let hurt_player = simulator.players[1];
    let parry_hitpoints = simulator.arena.get(parry_player).combat_details.max_hitpoints;
    simulator.arena.get_mut(hurt_player).combat_details.current_hitpoints = 500.0;

    simulator.heal_lowest_hitpoints_ally_on_parry(parry_player);

    assert_eq!(simulator.arena.get(hurt_player).combat_details.current_hitpoints, 600.0);
    assert_eq!(simulator.arena.get(parry_player).combat_details.current_hitpoints, parry_hitpoints);
    let heal = simulator.tally.calls.last().expect("heal is recorded");
    assert_eq!(heal.method, "addHitpointsGained");
    assert_eq!(heal.args, vec![json!(SECOND_PLAYER), json!("parry"), json!(100.0)]);
}

#[test]
fn fortify_stacks_three_times_and_expires_after_five_seconds() {
    let player = unit_spec(PLAYER, true, &[("fortify", 0.1), ("armor", 100.0), ("fireResistance", 50.0)]);
    let (mut simulator, player_id, enemy_id) = start_battle(player, unit_spec("/e/0", false, &[]));
    let base_armor = simulator.arena.get(player_id).combat_details.total_armor;
    let base_fire = simulator.arena.get(player_id).combat_details.total_fire_resistance;

    for expected_stacks in [1.0, 2.0, 3.0, 3.0] {
        simulator.apply_on_attacked_effects(enemy_id, player_id).expect("fortify applies");
        let details = &simulator.arena.get(player_id).combat_details;
        assert!((details.total_armor - base_armor * (1.0 + 0.1 * expected_stacks)).abs() < 1e-9);
        assert!((details.total_fire_resistance - base_fire * (1.0 + 0.1 * expected_stacks)).abs() < 1e-9);
    }

    // 四次叠层只保留最后一次排程的到期事件。
    let expiration = simulator.queue.get_next_event().expect("expiration scheduled");
    assert_eq!(expiration.time(), 5.0 * ONE_SECOND);
    simulator.process_event(expiration).expect("expiration processes");
    assert!((simulator.arena.get(player_id).combat_details.total_armor - base_armor).abs() < 1e-9);

    simulator.apply_on_attacked_effects(enemy_id, player_id).expect("fortify applies again");
    let restarted_armor = simulator.arena.get(player_id).combat_details.total_armor;
    assert!((restarted_armor - base_armor * 1.1).abs() < 1e-9, "过期后从一层重新叠");
}

#[test]
fn provoke_expose_lowers_the_attackers_resistances_up_to_the_cap() {
    for (armor, expected_ratio) in [(80.0, None), (1.0e6, Some(0.5))] {
        let player = unit_spec(PLAYER, true, &[("armor", armor)]);
        let enemy = unit_spec("/e/0", false, &[("armor", 100.0)]);
        let (mut simulator, player_id, enemy_id) = start_battle(player, enemy);
        let expose = RawBuffInput {
            unique_hrid: Some(Hrid::BUFF_UNIQUE_PROVOKE_EXPOSE),
            type_hrid: Some(intern_hrid("/buff_types/expose")),
            ratio_boost: Some(0.04),
            flat_boost: Some(0.0),
            ratio_boost_cap: Some(0.5),
            duration: Some(65.0 * ONE_SECOND),
            ..Default::default()
        };
        simulator.arena.get_mut(player_id).add_buff(&expose, 0.0, None, None).expect("expose registers");
        let base_armor = simulator.arena.get(enemy_id).combat_details.total_armor;
        let overall_resistance = simulator.arena.get(player_id).combat_details.overall_resistance();
        let lost_ratio = expected_ratio.unwrap_or(0.04 * overall_resistance / 100.0);

        simulator.apply_on_attacked_effects(enemy_id, player_id).expect("expose applies");

        let exposed_armor = simulator.arena.get(enemy_id).combat_details.total_armor;
        assert!((exposed_armor - base_armor * (1.0 - lost_ratio)).abs() < 1e-9, "armor {armor}");
        let expiration = simulator.queue.get_next_event().expect("expiration scheduled");
        assert_eq!(expiration.time(), 6.0 * ONE_SECOND);
        simulator.process_event(expiration).expect("expiration processes");
        assert!((simulator.arena.get(enemy_id).combat_details.total_armor - base_armor).abs() < 1e-9);
    }
}

#[test]
fn shield_bash_buff_scales_with_the_damage_dealt() {
    let per_damage_armor = Buff {
        unique_hrid: intern_hrid("/buff_uniques/rule_test_shield_bash"),
        type_hrid: intern_hrid("/buff_types/armor"),
        ratio_boost: 0.0,
        flat_boost: 0.25,
        duration: Some(12.0 * ONE_SECOND),
        start_time: None,
        multiplier_for_skill_hrid: Hrid::EMPTY,
        multiplier_per_skill_level: 0.0,
        ratio_boost_cap: None,
        is_per_damage_dealt: true,
    };
    let self_buff = AbilityEffect {
        target_type: intern_hrid("self"),
        effect_type: intern_hrid("/ability_effect_types/buff"),
        buffs: vec![per_damage_armor],
        ..damage_effect()
    };
    let mut player = unit_spec(PLAYER, true, &[]);
    player.abilities = vec![Some(ability(vec![damage_effect(), self_buff], false))];
    let (mut simulator, player_id, _) = start_battle(player, unit_spec("/e/0", false, &[]));
    let base_armor = simulator.arena.get(player_id).combat_details.total_armor;

    assert_eq!(simulator.try_use_ability(player_id, 0), Ok(true));

    let damage = attack_damages(&simulator)[0];
    assert!(damage > 0.0);
    let armor = simulator.arena.get(player_id).combat_details.total_armor;
    assert!((armor - (base_armor + 0.25 * damage)).abs() < 1e-9);
}

#[test]
fn echo_repeats_the_ability_at_half_strength() {
    let mut damages = Vec::new();
    for echo in [0.0, 1.0] {
        let mut player = unit_spec(PLAYER, true, &[("echo", echo)]);
        player.abilities = vec![Some(ability(vec![damage_effect()], false))];
        let (mut simulator, player_id, _) = start_battle(player, unit_spec("/e/0", false, &[]));
        assert_eq!(simulator.try_use_ability(player_id, 0), Ok(true));
        damages.push(attack_damages(&simulator));
    }
    assert_eq!(damages[0].len(), 1);
    assert_eq!(damages[1].len(), 2);
    assert_eq!(damages[0][0], damages[1][0], "主施法不受回响影响");
    assert!((damages[1][1] / damages[1][0] - 0.5).abs() < 0.02, "回响为一半：{:?}", damages[1]);
}

#[test]
fn charging_is_visible_while_casting_and_ends_when_interrupted() {
    let stunning = AbilityEffect { stun_chance: Some(1.0), stun_duration: Some(ONE_SECOND), ..damage_effect() };
    let silencing =
        AbilityEffect { silence_chance: Some(1.0), silence_duration: Some(ONE_SECOND), ..damage_effect() };
    for (label, interrupting_effect) in [("stun", stunning), ("silence", silencing)] {
        let mut enemy = unit_spec("/e/0", false, &[]);
        enemy.abilities = vec![Some(ability(vec![damage_effect()], true))];
        let mut player = unit_spec(PLAYER, true, &[]);
        player.abilities = vec![Some(ability(vec![interrupting_effect], false))];
        let (mut simulator, player_id, enemy_id) = start_battle(player, enemy);
        // 怪物首发有冷却：直接视为已就绪。
        simulator.arena.get_mut(enemy_id).abilities[0].as_mut().expect("ability").last_used =
            crate::ability::default_last_used();

        simulator.add_next_attack_event(enemy_id).expect("charge starts");
        let cast_speed = simulator.arena.get(enemy_id).combat_details.combat_stats.cast_speed;
        let charge_end_time = 5.0 * ONE_SECOND / (1.0 + cast_speed);
        assert_eq!(simulator.arena.get(enemy_id).charge_end_time, Some(charge_end_time), "{label}");
        assert!(has_event(&simulator, Hrid::EVENT_ABILITY_CAST_END, enemy_id), "{label}");

        assert_eq!(simulator.try_use_ability(player_id, 0), Ok(true));

        assert_eq!(simulator.arena.get(enemy_id).charge_end_time, None, "{label}");
        assert!(!has_event(&simulator, Hrid::EVENT_ABILITY_CAST_END, enemy_id), "{label}");
        // 晕眩期间不行动；沉默则立刻改排普攻。
        assert_eq!(has_event(&simulator, Hrid::EVENT_AUTO_ATTACK, enemy_id), label == "silence", "{label}");
        let interrupted_ability = simulator.arena.get(enemy_id).abilities[0].as_ref().expect("ability");
        assert_eq!(interrupted_ability.last_used, crate::ability::default_last_used(), "中断不进冷却");
    }
}

#[test]
fn monster_opening_cooldowns_stay_inside_the_official_bands() {
    let mut normal_ratios = Vec::new();
    let mut special_ratios = Vec::new();
    let mut unit = CombatUnit { is_player: false, ..Default::default() };
    let special = Ability { is_special_ability: true, ..ability(vec![damage_effect()], false) };
    unit.abilities = vec![Some(special), Some(ability(vec![damage_effect()], false))];
    let mut rng = Mulberry32::new(9);
    for _ in 0..500 {
        unit.reset_cooldowns(0.0, &mut rng);
        for (slot, ratios) in [(0, &mut special_ratios), (1, &mut normal_ratios)] {
            let ability = unit.abilities[slot].as_ref().expect("ability");
            ratios.push((ability.last_used + ability.cooldown_duration) / ability.cooldown_duration);
        }
    }
    for (ratios, minimum, maximum) in [(&special_ratios, 0.1, 0.4), (&normal_ratios, 0.3, 0.7)] {
        let lowest = ratios.iter().copied().fold(f64::INFINITY, f64::min);
        let highest = ratios.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        assert!(lowest >= minimum - 1e-9 && lowest < minimum + 0.02, "{lowest}");
        assert!(highest <= maximum + 1e-9 && highest > maximum - 0.02, "{highest}");
    }
}
