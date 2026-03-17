export interface CurrencyPair {
  pair: string;
  name: string;
  base: string;
  quote: string;
}

export const CURRENCY_PAIRS: CurrencyPair[] = [
  { pair: "USD/BRL", name: "Dólar Americano / Real", base: "USD", quote: "BRL" },
  { pair: "EUR/BRL", name: "Euro / Real", base: "EUR", quote: "BRL" },
  { pair: "GBP/BRL", name: "Libra Esterlina / Real", base: "GBP", quote: "BRL" },
  { pair: "BTC/BRL", name: "Bitcoin / Real", base: "BTC", quote: "BRL" },
];
