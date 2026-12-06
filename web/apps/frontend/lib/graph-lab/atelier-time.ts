const playbackFactors = [0.25, 0.5, 1, 2, 5];
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });

export function playbackRates(nominal: number, historical: readonly number[] = []) {
  return [...new Set([...playbackFactors.map(factor => nominal * factor), ...historical])].sort((a, b) => a - b);
}

export function playbackRateLabel(rate: number, nominal: number, minutesPerUnit: number) {
  const minutes = rate * minutesPerUnit;
  const [amount, unit] = minutes >= 1440 ? [minutes / 1440, 'j simulés']
    : minutes >= 60 ? [minutes / 60, 'h simulées']
    : minutes >= 1 ? [minutes, 'min simulées'] : [minutes * 60, 's simulées'];
  return `×${number.format(rate / nominal)} · 1 s réelle = ${number.format(amount)} ${unit}`;
}

export function adjacentDates(dates: readonly number[], day: number) {
  let first = 0;
  let last = dates.length;
  while (first < last) {
    const middle = Math.floor((first + last) / 2);
    if (dates[middle]! < day) first = middle + 1;
    else last = middle;
  }
  return { previous: dates[first - 1], next: dates[dates[first] === day ? first + 1 : first] };
}

export function observationDates(begin: number, end: number, step: number) {
  const intervals = Math.ceil((end - begin) / step);
  return [...Array.from({ length: intervals }, (_, index) => begin + index * step), end];
}

export function consultationDate(day: number, interval: number) {
  return Math.abs(day - Math.round(day / interval) * interval) < 1e-10;
}

export function validHorizon(value: string, min: number, max: number, integer = false) {
  const days = Number(value);
  return value.trim() !== '' && Number.isFinite(days) && days >= min && days <= max && (!integer || Number.isInteger(days));
}

export function configurationChanged(calculated: string | undefined, draft: string) {
  return calculated !== undefined && calculated !== draft;
}
