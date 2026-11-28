function delayForRate(perHour) { if (!perHour || perHour <= 0) return 0; return Math.round(3600000 / perHour); }
module.exports = { delayForRate };
