export const economyUnits = {
  fishPrice: 'FCFA/kg', fuelPrice: 'FCFA/L', fuelPerKm: 'L/km', fuelPerHour: 'L/h',
  tripCost: 'FCFA/sortie', initialCash: 'FCFA', soldFraction: 'fraction',
  landing: 'convention', sales: 'convention', propulsion: 'convention',
} as const;

export interface EconomicParameter<T = number | string | null> {
  value: T;
  unit: string;
  source: string;
  referenceDate: string;
  status: 'experimental' | 'declared' | 'documented' | 'calibrated';
  availability: 'enabled' | 'disabled' | 'unknown';
  range?: [number, number];
}

export interface EconomicPeriodicExpense {
  id: string;
  category: 'maintenance' | 'fishing-rights' | 'other';
  amount: EconomicParameter<number | null>;
  firstDay: EconomicParameter<number>;
  intervalDays: EconomicParameter<number>;
  boatId?: string;
}

export interface EconomicEquipment {
  id: string;
  boatId?: string;
  purchaseDay: EconomicParameter<number>;
  purchasePrice: EconomicParameter<number | null>;
  residualValue: EconomicParameter<number>;
  lifeDays: EconomicParameter<number | null>;
}

export interface EconomicBoatAssignment {
  boatId: string;
  accountId?: string;
  operatorId?: string;
  beneficiaryId?: string;
  groupId?: string;
  propulsion?: EconomicParameter<Propulsion>;
}

type Propulsion = 'distance' | 'duration' | 'unpowered';
type NumericKey = 'fishPrice' | 'fuelPrice' | 'fuelPerKm' | 'fuelPerHour' | 'tripCost' | 'initialCash' | 'soldFraction';

export type EconomicParameters = { [K in NumericKey]: EconomicParameter<number | null> } & {
  schemaVersion: 1;
  id: string;
  landing: EconomicParameter<'base-return' | 'none'>;
  sales: EconomicParameter<'immediate' | 'explicit' | 'none'>;
  propulsion: EconomicParameter<Propulsion>;
  periodicCoverage: EconomicParameter<null>;
  equipmentCoverage: EconomicParameter<null>;
  periodic: EconomicPeriodicExpense[];
  equipment: EconomicEquipment[];
  groups: string[];
  boats: EconomicBoatAssignment[];
};

export function validateEconomicParameters(input: unknown): EconomicParameters {
  function require(ok: unknown, field: string): asserts ok {
    if (!ok) throw new Error(`Paramètres économiques invalides · ${field}.`);
  }
  function record(value: unknown): Record<string, unknown> {
    require(value && typeof value === 'object' && !Array.isArray(value), 'objet attendu');
    return value as Record<string, unknown>;
  }
  function list(value: unknown, field: string) {
    require(Array.isArray(value) && value.length <= 1000, field);
    return value as unknown[];
  }
  function identifier(value: unknown, field: string) {
    require(typeof value === 'string' && value.trim() && value.length <= 120, field);
    return value;
  }
  function parameter(value: unknown, key: string, unit: string, valid: (value: unknown) => boolean,
    { nullable = false, policy = false }: { nullable?: boolean; policy?: boolean } = {}) {
    const row = record(value);
    require(row.unit === unit && typeof row.source === 'string' && row.source.trim() && row.source.length <= 2048, key);
    const date = row.referenceDate;
    require(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date, `${key} · date`);
    require(['experimental', 'declared', 'documented', 'calibrated'].includes(String(row.status)) &&
      ['enabled', 'disabled', 'unknown'].includes(String(row.availability)), `${key} · provenance`);
    require(policy ? row.availability === 'enabled' && valid(row.value) :
      row.availability === 'enabled' ? valid(row.value) : nullable && row.value === null, `${key} · valeur`);
    if (row.range !== undefined) {
      require(Array.isArray(row.range) && row.range.length === 2 && typeof row.value === 'number' &&
        row.range.every(valid) && row.range[0] <= row.value && row.range[1] >= row.value, `${key} · plage`);
    }
    return row;
  }
  const nonnegative = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const positiveDays = (value: unknown) => nonnegative(value) && (value as number) >= 1 / 24;
  const allowed = (...values: string[]) => (value: unknown) => typeof value === 'string' && values.includes(value);
  const propulsion = allowed('distance', 'duration', 'unpowered');
  const row = record(input);
  require(row.schemaVersion === 1, 'version');
  identifier(row.id, 'identifiant du jeu');
  for (const key of ['fishPrice', 'fuelPrice', 'fuelPerKm', 'fuelPerHour', 'tripCost', 'initialCash', 'soldFraction'] as const) {
    const valid = key === 'soldFraction' ? (value: unknown) => nonnegative(value) && (value as number) <= 1 : nonnegative;
    parameter(row[key], key, economyUnits[key], valid, { nullable: true });
  }
  parameter(row.propulsion, 'propulsion', 'convention', propulsion, { policy: true });
  parameter(row.landing, 'débarquement', 'convention', allowed('base-return', 'none'), { policy: true });
  parameter(row.sales, 'vente', 'convention', allowed('immediate', 'explicit', 'none'), { policy: true });
  for (const key of ['periodicCoverage', 'equipmentCoverage']) {
    parameter(row[key], key, 'couverture', value => value === null, { nullable: true });
  }

  const groups = list(row.groups, 'groupes').map(value => identifier(value, 'groupe'));
  require(groups.length === new Set(groups).size, 'groupes en double');
  const boatIds = new Set<string>();
  const accountIds = new Set<string>();
  for (const value of list(row.boats, 'pirogues')) {
    const boat = record(value);
    const id = identifier(boat.boatId, 'pirogue');
    require(!boatIds.has(id), 'pirogue en double');
    boatIds.add(id);
    for (const key of ['accountId', 'operatorId', 'beneficiaryId', 'groupId']) {
      if (boat[key] !== undefined) identifier(boat[key], key);
    }
    const account = String(boat.accountId ?? `compte/${id}`);
    require(!accountIds.has(account), 'compte en double');
    accountIds.add(account);
    require(boat.groupId === undefined || groups.includes(boat.groupId as string), 'groupe inconnu');
    if (boat.propulsion !== undefined) parameter(boat.propulsion, 'propulsion de la pirogue', 'convention', propulsion, { policy: true });
  }

  for (const kind of ['periodic', 'equipment'] as const) {
    const ids = new Set<string>();
    for (const value of list(row[kind], kind)) {
      const item = record(value);
      const id = identifier(item.id, kind);
      require(!ids.has(id), `${kind} en double`);
      ids.add(id);
      if (item.boatId !== undefined) identifier(item.boatId, 'pirogue concernée');
      if (kind === 'periodic') {
        require(['maintenance', 'fishing-rights', 'other'].includes(String(item.category)), 'nature des frais');
        parameter(item.amount, id, 'FCFA/échéance', nonnegative, { nullable: true });
        parameter(item.firstDay, `${id} · première échéance`, 'j', nonnegative, { policy: true });
        parameter(item.intervalDays, `${id} · intervalle (au moins une heure)`, 'j', positiveDays, { policy: true });
      } else {
        const price = parameter(item.purchasePrice, id, 'FCFA', nonnegative, { nullable: true });
        parameter(item.purchaseDay, `${id} · achat`, 'j', nonnegative, { policy: true });
        const residual = parameter(item.residualValue, `${id} · valeur résiduelle`, 'FCFA', nonnegative, { policy: true });
        parameter(item.lifeDays, `${id} · durée de vie (au moins une heure)`, 'j', positiveDays, { nullable: true });
        require(price.value === null || (residual.value as number) <= (price.value as number), 'valeur résiduelle supérieure à l’achat');
      }
    }
  }
  return input as EconomicParameters;
}

export function parameterValue(parameter: EconomicParameter<number | null>) {
  return parameter.availability === 'enabled' ? parameter.value : null;
}
