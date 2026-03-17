# Currency API

API em Node.js com Fastify para simular cotações de moedas e criptoativos em tempo real.

## O que a API faz

- Expõe um endpoint HTTP para snapshot das cotações.
- Expõe um endpoint de health check.
- Mantém um canal WebSocket para atualização contínua.
- Permite focar em um par específico para receber ticks com maior frequência.

As cotações são simuladas em memória. Não há integração com provedores externos.

## Stack

- Node.js
- TypeScript
- Fastify
- @fastify/cors
- @fastify/websocket

## Pré-requisitos

- Node.js 18 ou superior
- npm

## Instalação

```bash
npm install
```

## Como rodar

Modo desenvolvimento:

```bash
npm run dev
```

Build de produção:

```bash
npm run build
```

Executar build gerado:

```bash
npm start
```

Por padrão a API sobe na porta `3001`. Para alterar:

```bash
PORT=3002 npm start
```

## Endpoints HTTP

### GET /api/health

Retorna o status da aplicação.

Exemplo de resposta:

```json
{
  "status": "ok"
}
```

### GET /api/quotes

Retorna um snapshot com todas as cotações disponíveis no momento.

Exemplo de resposta:

```json
[
  {
    "pair": "USD/BRL",
    "name": "Dólar Americano / Real",
    "price": 5.84094,
    "change": -0.00906,
    "changePercent": -0.15,
    "high": 5.85377,
    "low": 5.83896,
    "updatedAt": "2026-03-17T05:22:25.977Z"
  }
]
```

## WebSocket

Endpoint:

```text
ws://localhost:3001/ws
```

Ao conectar, o cliente recebe imediatamente uma mensagem do tipo `snapshot` com todas as cotações.

Exemplo:

```json
{
  "type": "snapshot",
  "data": [
    {
      "pair": "USD/BRL",
      "name": "Dólar Americano / Real",
      "price": 5.84051,
      "change": -0.00949,
      "changePercent": -0.16,
      "high": 5.85377,
      "low": 5.83896,
      "updatedAt": "2026-03-17T05:22:41.527Z"
    }
  ]
}
```

### Atualização padrão

Clientes sem foco recebem mensagens do tipo `tick` aproximadamente a cada 2 segundos com a lista completa de pares.

### Foco em um par

Para receber atualizações mais frequentes de um único par:

```json
{
  "type": "focus",
  "pair": "USD/BRL"
}
```

Resposta esperada:

```json
{
  "type": "tick",
  "data": [
    {
      "pair": "USD/BRL",
      "name": "Dólar Americano / Real",
      "price": 5.84272,
      "change": -0.00728,
      "changePercent": -0.12,
      "high": 5.85377,
      "low": 5.83896,
      "updatedAt": "2026-03-17T05:22:41.701Z"
    }
  ]
}
```

Para remover o foco e voltar ao fluxo padrão:

```json
{
  "type": "unfocus"
}
```

## Pares disponíveis

- USD/BRL
- EUR/BRL
- GBP/BRL
- BTC/BRL

## Estrutura do projeto

```text
src/
  currencies.ts
  quote-engine.ts
  server.ts
```

## Observações

- As cotações são obtidas da AwesomeAPI (economia.awesomeapi.com.br) a cada 60 segundos.
- Se a API principal estiver indisponível, fontes alternativas (er-api, CoinGecko) são consultadas.
- Se nenhuma fonte responder, valores fallback hardcoded são usados.
- Entre os ciclos de fetch, os preços variam por micro-simulação em memória.