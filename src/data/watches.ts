export type HandStyle = 'spade' | 'breguet' | 'lance';
export type Numerals = 'roman' | 'arabic';
export type LidPattern = 0 | 1 | 2 | 3;

export type Watch = {
  id: string;
  name: string;
  year: number;
  origin: string;
  metal: string;
  size: string;
  rate: string;
  price: number;
  story: string;
  look: {
    metal: string;
    roughness: number;
    dial: string;
    ink: string;
    accent: string;
    hands: string;
    handsMetal: number;
    handStyle: HandStyle;
    numerals: Numerals;
    lid: LidPattern;
  };
};

export const watches: Watch[] = [
  {
    id: 'ferroviario',
    name: 'Ferroviário',
    year: 1912,
    origin: 'Suíça',
    metal: 'Latão',
    size: '48 mm',
    rate: '8 s por dia',
    price: 2900,
    story:
      'Mostrador de esmalte, romanos grandes e trilho de minutos, para ler a hora de relance com o trem já andando.',
    look: {
      metal: '#d2a04a',
      roughness: 0.2,
      dial: '#efece0',
      ink: '#14140f',
      accent: '#8c1f2d',
      hands: '#14234f',
      handsMetal: 1,
      handStyle: 'spade',
      numerals: 'roman',
      lid: 0,
    },
  },
  {
    id: 'domingo',
    name: 'Domingo',
    year: 1904,
    origin: 'França',
    metal: 'Prata 800',
    size: '46 mm',
    rate: '12 s por dia',
    price: 3600,
    story:
      'Algarismos inclinados e ponteiros de maçã vazada. A prata tem um amassado leve perto da coroa, que decidimos deixar.',
    look: {
      metal: '#dcd8cf',
      roughness: 0.17,
      dial: '#f2f1ea',
      ink: '#1b2440',
      accent: '#1b2440',
      hands: '#14234f',
      handsMetal: 1,
      handStyle: 'breguet',
      numerals: 'arabic',
      lid: 1,
    },
  },
  {
    id: 'madrugada',
    name: 'Madrugada',
    year: 1926,
    origin: 'Suíça',
    metal: 'Aço enegrecido',
    size: '50 mm',
    rate: '6 s por dia',
    price: 2400,
    story:
      'Fundo preto e algarismos cor de osso. É o mais discreto dos quatro e o que melhor aguenta uso diário.',
    look: {
      metal: '#56585a',
      roughness: 0.27,
      dial: '#12130f',
      ink: '#e6dcc0',
      accent: '#c8963e',
      hands: '#e9dfc4',
      handsMetal: 0.15,
      handStyle: 'lance',
      numerals: 'arabic',
      lid: 2,
    },
  },
  {
    id: 'herdeiro',
    name: 'Herdeiro',
    year: 1898,
    origin: 'Inglaterra',
    metal: 'Ouro rosé plaqueado',
    size: '52 mm',
    rate: '15 s por dia',
    price: 4800,
    story:
      'O mais antigo da vitrine. Mostrador cor de champanhe e tampa trabalhada até a borda, gasta só onde o polegar abria.',
    look: {
      metal: '#d9946f',
      roughness: 0.19,
      dial: '#e2cda3',
      ink: '#2a1710',
      accent: '#7a2a1c',
      hands: '#20180f',
      handsMetal: 0.7,
      handStyle: 'breguet',
      numerals: 'roman',
      lid: 3,
    },
  },
];

export const formatPrice = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
