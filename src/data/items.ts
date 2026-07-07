export interface ItemDef {
  id: string;
  name: string;
  short: string;
  desc: string;
  price: number;      // base sell price at Triton Hub
  sellable: boolean;
  weightless?: boolean; // data & quest items take no cargo space
  color: string;
}

export const ITEMS: Record<string, ItemDef> = {
  iron: {
    id: 'iron', name: 'Iron Ore', short: 'FE', price: 8, sellable: true, color: '#9aa3ad',
    desc: 'Common structural metal. The lifeblood of frontier industry.',
  },
  titanium: {
    id: 'titanium', name: 'Titanium', short: 'TI', price: 24, sellable: true, color: '#c9d4e0',
    desc: 'Light, strong, always in demand at the shipyards.',
  },
  fuel_cells: {
    id: 'fuel_cells', name: 'Fuel Cells', short: 'FU', price: 16, sellable: true, color: '#ffb454',
    desc: 'Compressed deuterium slush. Handle with respect.',
  },
  rare_crystal: {
    id: 'rare_crystal', name: 'Rare Crystal', short: 'RC', price: 65, sellable: true, color: '#67f0d8',
    desc: 'Piezo-resonant lattice. Research divisions pay well.',
  },
  alien_fragment: {
    id: 'alien_fragment', name: 'Alien Fragment', short: 'AF', price: 150, sellable: true, color: '#b48cff',
    desc: 'It hums when nobody is looking at it.',
  },
  cyber_core: {
    id: 'cyber_core', name: 'Cyber Core', short: 'CC', price: 220, sellable: true, color: '#ff5d5d',
    desc: 'Collective processing node. Still warm.',
  },
  salvage_components: {
    id: 'salvage_components', name: 'Salvage Components', short: 'SV', price: 35, sellable: true, color: '#8fa87e',
    desc: 'Stripped hull plating, servos, half-melted relays.',
  },
  ancient_tech: {
    id: 'ancient_tech', name: 'Ancient Technology', short: 'AT', price: 500, sellable: true, color: '#ffd86b',
    desc: 'Older than every calendar humanity has kept.',
  },
  missile: {
    id: 'missile', name: 'Seeker Missile', short: 'MSL', price: 40, sellable: false, weightless: true, color: '#ff8433',
    desc: 'Fire-and-forget seeker. The warhead does the negotiating.',
  },
  research_data: {
    id: 'research_data', name: 'Research Data', short: 'RD', price: 0, sellable: false, weightless: true, color: '#5aa7ff',
    desc: 'Sensor logs, decoded signals, anomaly readings.',
  },
  black_box: {
    id: 'black_box', name: 'Black Box', short: 'BB', price: 0, sellable: false, weightless: true, color: '#e8ecf2',
    desc: 'Flight recorder of the Silent Wreck. Encrypted.',
  },
};
