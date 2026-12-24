class Buff {
  startTime;

  constructor(buff, level = 1) {
    this.uniqueHrid = buff.uniqueHrid;
    this.typeHrid = buff.typeHrid;
    this.ratioBoost = buff.ratioBoost + (level - 1) * buff.ratioBoostLevelBonus;
    this.flatBoost = buff.flatBoost + (level - 1) * buff.flatBoostLevelBonus;
    this.duration = buff.duration;
    this.multiplierForSkillHrid = buff.multiplierForSkillHrid ?? '';
    this.multiplierPerSkillLevel = buff.multiplierPerSkillLevel ?? 0;
    // 只有少数增益带这两个字段（挑衅破防的上限、盾击按伤害计算的自增益），缺失时不写入。
    if (buff.ratioBoostCap > 0) this.ratioBoostCap = buff.ratioBoostCap;
    if (buff.isPerDamageDealt) this.isPerDamageDealt = true;
  }

  static createFromDTO(dto) {
    let buff = Object.create(Buff.prototype);

    buff.uniqueHrid = dto?.uniqueHrid ?? '';
    buff.typeHrid = dto?.typeHrid ?? '';
    buff.ratioBoost = Number(dto?.ratioBoost ?? 0);
    buff.flatBoost = Number(dto?.flatBoost ?? 0);
    buff.duration = Number(dto?.duration ?? 0);
    buff.startTime = dto?.startTime ?? null;
    buff.multiplierForSkillHrid = dto?.multiplierForSkillHrid ?? '';
    buff.multiplierPerSkillLevel = Number(dto?.multiplierPerSkillLevel ?? 0);
    if (dto?.ratioBoostCap > 0) buff.ratioBoostCap = Number(dto.ratioBoostCap);
    if (dto?.isPerDamageDealt) buff.isPerDamageDealt = true;

    return buff;
  }
}

export default Buff;
