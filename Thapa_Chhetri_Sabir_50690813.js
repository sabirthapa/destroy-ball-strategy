module.exports = {
  name: 'Adaptive Strategy',

  decide(context) {
    const {
      line = [1, 2, 3, 4],
      lineScores = [1, 1, 1, 1],
      availableEnergy = 0,
      player = {},
      players = [],
      maxEnergy = 8
    } = context || {};

    const safeLine = Array.isArray(line) && line.length > 0 ? line : [1, 2, 3, 4];
    const safeScores = Array.isArray(lineScores) && lineScores.length === safeLine.length
      ? lineScores
      : safeLine.map(() => 1);

    const allocations = safeLine.map(() => 0);

    if (!Number.isInteger(availableEnergy) || availableEnergy <= 0) {
      return { allocations };
    }

    const n = safeLine.length;
    const ownPoints = Number(player.points) || 0;
    const roomCount = players.length || 1;
    const totalPoints = players.reduce((sum, p) => sum + (Number(p.points) || 0), 0);
    const averagePoints = totalPoints / roomCount;
    const maxPoints = players.reduce((max, p) => Math.max(max, Number(p.points) || 0), 0);
    const differenceToTop = maxPoints - ownPoints;
    const trailing = ownPoints < averagePoints;

    const balls = safeScores.map((score, index) => ({
      index,
      score: Number(score) || 0,
      value: Number(safeLine[index]) || 0
    }));

    const sortedByScore = balls.slice().sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.value !== a.value) return b.value - a.value;
      return a.index - b.index;
    });

    const primary = sortedByScore[0];
    const secondary = sortedByScore[1] || primary;

    let predictedFinalBase = 0;

    if (n <= 4) {
      const remainingVals = safeLine.filter((_, index) => index !== primary.index);
      if (remainingVals.length === 3) {
        predictedFinalBase = remainingVals.reduce((prod, value) => prod * value, 1);
      }
    } else {
      const values = safeLine
        .map((value, index) => ({ value, index }))
        .sort((a, b) => b.value - a.value);

      let count = 0;
      let prod = 1;

      for (const { value, index } of values) {
        if (index === primary.index) continue;

        prod *= value;
        count += 1;

        if (count === 3) break;
      }

      if (count === 3) {
        predictedFinalBase = prod;
      }
    }

    const scoreNow = Number(primary.score) || 0;
    const currentEnergy = Number(player.energy) || availableEnergy;
    const energyAfterPass = Math.min(maxEnergy, currentEnergy + 1);

    const ratio = predictedFinalBase > 0
      ? (scoreNow * availableEnergy) / (predictedFinalBase * Math.max(1, energyAfterPass))
      : Infinity;

    let mode;

    if (n <= 4) {
      if (ratio >= 1 || trailing) {
        mode = 'attack';
      } else if (ratio >= 0.6) {
        mode = 'balanced';
      } else {
        mode = 'build';
      }
    } else {
      if (trailing && differenceToTop > (predictedFinalBase || 1) * 0.5) {
        mode = 'attack';
      } else if (ratio >= 1.2) {
        mode = 'attack';
      } else if (ratio >= 0.8) {
        mode = 'balanced';
      } else {
        mode = 'build';
      }
    }

    if (mode === 'attack') {
      allocations[primary.index] = availableEnergy;
    } else if (mode === 'balanced') {
      const primarySpend = Math.max(1, Math.floor(availableEnergy / 2));
      allocations[primary.index] = primarySpend;

      const remaining = availableEnergy - primarySpend;
      if (remaining > 0 && secondary.index !== primary.index) {
        allocations[secondary.index] = remaining;
      }
    } else {
      let remaining = availableEnergy;

      const sortedAsc = balls.slice().sort((a, b) => {
        if (a.score !== b.score) return a.score - b.score;
        return a.index - b.index;
      });

      for (const { index } of sortedAsc) {
        if (index === primary.index) continue;
        if (remaining <= 0) break;

        allocations[index] = 1;
        remaining -= 1;
      }
    }

    return { allocations };
  }
};