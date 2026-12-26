# 🛒 Supermarket

**Demo ao vivo / Live demo:** https://supermarket-gabrieldeholanda.netlify.app

> Aplicação de carrinho de compras (frontend) construída em **Angular 20**, que consome uma **API interna (backend próprio)** para CRUD de produtos e a **API pública ViaCEP** para autocompletar endereço de entrega.
>
> Shopping cart **frontend** application built with **Angular 20**, consuming a **custom internal API (backend)** for product CRUD and the **public ViaCEP API** for delivery address autocomplete.

---

## 🇧🇷 Português

### Visão geral

Este repositório contém o **frontend** de um sistema de carrinho de supermercado. A aplicação permite cadastrar, listar, editar e excluir produtos, calcular o total da compra e finalizar o pedido preenchendo um endereço de entrega (com busca automática por CEP).

Toda a persistência dos produtos é feita através de uma **API interna própria** (backend separado, não incluído neste repositório), consumida via `HttpClient` do Angular. O preenchimento de endereço utiliza a **API pública ViaCEP**.

> ⚠️ Este repositório contém **apenas o frontend**. O backend ("API interna") é um serviço separado que deve estar rodando para que a aplicação funcione por completo (ver [Configuração da API](#configuração-da-api)).

### Tecnologias

| Camada | Tecnologia |
|---|---|
| Framework | Angular 20 (standalone components) |
| Linguagem | TypeScript 5.9 |
| Estilo | CSS próprio + Font Awesome 7 + Lilita One / Figtree |
| HTTP | `@angular/common/http` (`HttpClient`) |
| Reatividade | RxJS 7 |
| Testes | Karma + Jasmine |
| CLI | Angular CLI 20.3 |

### Arquitetura

```
┌──────────────────┐        HTTP (REST/JSON)        ┌───────────────────────────┐
│                  │ ───────────────────────────────▶ │  API interna (backend)   │
│  Angular App     │  GET/POST/PUT/DELETE             │  https://localhost:7256  │
│  (este repo)     │  /api/Supermarket/*               │  /api/Supermarket        │
│                  │ ◀─────────────────────────────── │  (CRUD de produtos)      │
└─────────┬────────┘                                   └───────────────────────────┘
          │
          │  HTTP GET (consulta de CEP)
          ▼
┌───────────────────────────┐
│  ViaCEP (API pública)     │
│  https://viacep.com.br    │
└───────────────────────────┘
```

- **`App` (`src/app/app.ts`)**: componente raiz (standalone), concentra o estado da tela (lista de produtos, formulário, edição, checkout).
- **`Supermarket` (`src/app/services/supermarket.ts`)**: serviço injetável responsável por toda a comunicação com a API interna.
- **`VmItem` / `VmResult` (`src/app/models`)**: modelos que espelham o contrato de request/response da API.
- **ViaCEP**: consumido diretamente no componente (`fetchAddressByCep`) para preencher automaticamente rua, bairro, cidade e UF a partir do CEP informado.

### Funcionalidades

- ✅ Cadastro de produto (nome, preço, quantidade)
- ✅ Lista de 24 produtos com preço de exemplo: um toque coloca no carrinho, outro toque soma uma unidade
- ✅ Listagem de produtos vindos da API
- ✅ Edição inline de produtos (nome, preço e quantidade)
- ✅ Exclusão de produtos
- ✅ Cálculo automático de subtotal por item e total do carrinho
- ✅ Validação de formulário (nome obrigatório, preço > 0, quantidade inteira > 0)
- ✅ Bloqueio de produtos duplicados (comparação normalizada, ignorando acentos e maiúsculas/minúsculas)
- ✅ Parser de preço tolerante a formatos `1.234,56` / `1234.56` / `1234,56`
- ✅ Fluxo de finalização de compra com formulário de endereço
- ✅ Busca automática de endereço por CEP (integração com ViaCEP), assim que o 8º dígito é digitado; se a busca falhar, o endereço pode ser digitado
- ✅ Mensagens de erro amigáveis em caso de falha na API
- ✅ Interface animada (hero, parallax, revelação ao rolar, faixa contínua, seções fixas e transição de imagem), que segue o `prefers-reduced-motion` do sistema e tem um botão para ligar ou pausar
- ✅ Seção sobre o projeto, com os problemas resolvidos e as tecnologias

### Segurança

- **Cabeçalhos** (`netlify.toml`): a Content Security Policy só deixa rodar scripts do próprio site e só permite enviar dados ao site e ao ViaCEP. O site também não pode ser aberto dentro de outro (clickjacking).
- **Pedidos** (`netlify/functions/orders.mts`): só aceita JSON vindo do próprio site, confere cada campo, recalcula o total, limita o tamanho, reconhece uma tentativa repetida (não duplica o pedido) e aceita no máximo 200 pedidos por dia, além de um limite por IP configurado no Netlify. Não existe rota para ler pedidos.
- **Dados pessoais**: só produtos, cidade e estado são salvos. O CEP é consultado no ViaCEP; rua, número e complemento não são enviados.
- **Dependências**: o CI falha se um pacote de produção tiver falha grave conhecida, e o Dependabot propõe atualizações toda semana.
- **Segredos**: o projeto não usa nenhum. Se um dia precisar, guarde no painel do Netlify e leia só dentro de uma função: tudo em `src/` é público no navegador.

### Estrutura do projeto

```
supermarket/
├── src/
│   ├── app/
│   │   ├── models/
│   │   │   ├── vm-item.model.ts      # Contrato de um item/produto
│   │   │   └── vm-result.model.ts    # Envelope padrão de resposta da API
│   │   ├── services/
│   │   │   ├── supermarket.ts        # Serviço de consumo da API interna (CRUD)
│   │   │   └── supermarket.spec.ts   # Teste unitário do serviço
│   │   ├── app.ts                    # Componente raiz (lógica da tela)
│   │   ├── app.html                  # Template (formulário, tabela, checkout)
│   │   ├── app.css                   # Estilos do componente raiz
│   │   ├── app.config.ts             # Providers da aplicação (router, HttpClient, zone)
│   │   └── app.routes.ts             # Rotas (atualmente vazio)
│   ├── index.html
│   ├── main.ts                       # Bootstrap da aplicação Angular
│   └── styles.css                    # Estilos globais
├── public/
│   └── favicon.ico
├── angular.json                      # Configuração do Angular CLI/build
├── package.json
└── tsconfig*.json
```

### Modelos de dados

**`VmItem`** — representa um produto do carrinho:

```ts
interface VmItem {
  id?: number;
  name: string;
  amount: number;   // preço unitário
  quantity: number;
}
```

**`VmResult`** — envelope de resposta padrão esperado da API interna:

```ts
interface VmResult {
  data: object;
  message: string;
  friendlyErrorMessage: string;
  stackTrace: string;
}
```

### Configuração da API

A URL da API interna está definida (hardcoded) em `src/app/services/supermarket.ts`:

```ts
private readonly apiUrl = 'https://localhost:7256';
private readonly baseUrl = `${this.apiUrl}/api/Supermarket`;
```

Para apontar para o seu backend, ajuste `apiUrl` conforme o ambiente (dev/staging/produção). O ideal, em uma evolução futura, é extrair esse valor para os `environment.ts` do Angular.

Endpoints consumidos pelo frontend:

| Método | Rota | Ação |
|---|---|---|
| `GET` | `/api/Supermarket/GetItems` | Lista todos os produtos |
| `GET` | `/api/Supermarket/GetItemById/{id}` | Busca um produto pelo id |
| `POST` | `/api/Supermarket/AddItem` | Cria um novo produto |
| `PUT` | `/api/Supermarket/UpdateItem` | Atualiza um produto existente |
| `DELETE` | `/api/Supermarket/DeleteItem?idItem={id}` | Remove um produto |

> A API interna (backend) precisa estar rodando e acessível na URL configurada, além de liberar CORS para a origem do frontend (`http://localhost:4200` em desenvolvimento).

Adicionalmente, a tela de checkout consome a API pública **ViaCEP** (`https://viacep.com.br/ws/{cep}/json/`) para preencher automaticamente o endereço a partir do CEP digitado.

### Pré-requisitos

- [Node.js](https://nodejs.org/) 18+ (recomendado LTS)
- [Angular CLI](https://angular.dev/tools/cli) 20.x (`npm i -g @angular/cli`, opcional — os scripts do `package.json` já usam a versão local)
- A API interna (backend) rodando e acessível

### Instalação

```bash
git clone https://github.com/gabrielhsx30/supermarket.git
cd supermarket
npm install
```

### Executando em desenvolvimento

```bash
npm start
# ou
ng serve
```

Acesse `http://localhost:4200/`. A aplicação recarrega automaticamente a cada alteração nos arquivos-fonte.

> Certifique-se de que o backend (API interna) esteja rodando em `https://localhost:7256` (ou ajuste a URL em `supermarket.ts`) antes de usar a aplicação — sem ele, listagem/cadastro/edição/exclusão de produtos não funcionarão.

### Build de produção

```bash
npm run build
```

Os artefatos de build são gerados em `dist/`.

### Testes

```bash
npm test
```

Executa os testes unitários com Karma + Jasmine.

### Scripts disponíveis

| Script | Descrição |
|---|---|
| `npm start` | Sobe o servidor de desenvolvimento (`ng serve`) |
| `npm run start:demo` | Sobe a aplicação com API simulada em memória (sem backend) |
| `npm run build` | Gera o build de produção |
| `npm run build:demo` | Gera o build de demonstração em `dist/demo` |
| `npm run watch` | Build em modo watch (configuração de desenvolvimento) |
| `npm test` | Executa os testes unitários |

### Limitações conhecidas / próximos passos

- URL da API está fixa no código (`supermarket.ts`); recomenda-se migrar para `environment.ts`.
- `VmResult.data` é tipado como `object` genérico — poderia ser tipado como `VmItem[]` para maior segurança de tipos.
- Não há tratamento de autenticação/autorização na comunicação com a API interna.
- A finalização de compra (`confirmPurchase`) apenas simula o pedido (via mensagem na tela): remove os itens do carrinho na API (`DeleteItem`), mas não envia os dados de checkout para nenhum backend.

---

## 🇬🇧 English

### Overview

This repository holds the **frontend** of a supermarket shopping-cart application. It allows creating, listing, editing and deleting products, calculating the cart total, and completing a purchase by filling in a delivery address (with automatic lookup by ZIP code).

All product persistence goes through a **custom internal API** (a separate backend, not included in this repository), consumed via Angular's `HttpClient`. Address autofill is powered by the **public ViaCEP API**.

> ⚠️ This repository contains **only the frontend**. The backend ("internal API") is a separate service that must be running for the app to work end-to-end (see [API configuration](#api-configuration)).

### Tech stack

| Layer | Technology |
|---|---|
| Framework | Angular 20 (standalone components) |
| Language | TypeScript 5.9 |
| Styling | Custom CSS + Font Awesome 7 + Lilita One / Figtree |
| HTTP | `@angular/common/http` (`HttpClient`) |
| Reactivity | RxJS 7 |
| Testing | Karma + Jasmine |
| CLI | Angular CLI 20.3 |

### Architecture

```
┌──────────────────┐        HTTP (REST/JSON)        ┌───────────────────────────┐
│                  │ ───────────────────────────────▶ │  Internal API (backend)  │
│  Angular App     │  GET/POST/PUT/DELETE             │  https://localhost:7256  │
│  (this repo)     │  /api/Supermarket/*               │  /api/Supermarket        │
│                  │ ◀─────────────────────────────── │  (product CRUD)          │
└─────────┬────────┘                                   └───────────────────────────┘
          │
          │  HTTP GET (ZIP code lookup)
          ▼
┌───────────────────────────┐
│  ViaCEP (public API)      │
│  https://viacep.com.br    │
└───────────────────────────┘
```

- **`App` (`src/app/app.ts`)**: root standalone component, holds the screen's state (product list, form, editing, checkout).
- **`Supermarket` (`src/app/services/supermarket.ts`)**: injectable service responsible for all communication with the internal API.
- **`VmItem` / `VmResult` (`src/app/models`)**: models mirroring the API's request/response contract.
- **ViaCEP**: consumed directly in the component (`fetchAddressByCep`) to auto-fill street, neighborhood, city and state from a given ZIP code (CEP).

### Features

- ✅ Product creation (name, price, quantity)
- ✅ 24 ready-to-pick products with example prices: one tap adds to the cart, another adds one more unit
- ✅ Product listing fetched from the API
- ✅ Inline product editing (name, price and quantity)
- ✅ Product deletion
- ✅ Automatic subtotal-per-item and cart total calculation
- ✅ Form validation (required name, price > 0, integer quantity > 0)
- ✅ Duplicate-product guard (accent- and case-insensitive comparison)
- ✅ Price parser tolerant of `1.234,56` / `1234.56` / `1234,56` formats
- ✅ Checkout flow with delivery address form
- ✅ Automatic address lookup by ZIP code (ViaCEP integration) as soon as the 8th digit is typed; if the lookup fails, the address can be typed
- ✅ Friendly error messages on API failures

### Project structure

```
supermarket/
├── src/
│   ├── app/
│   │   ├── models/
│   │   │   ├── vm-item.model.ts      # Item/product contract
│   │   │   └── vm-result.model.ts    # Standard API response envelope
│   │   ├── services/
│   │   │   ├── supermarket.ts        # Internal API consumption service (CRUD)
│   │   │   └── supermarket.spec.ts   # Service unit test
│   │   ├── app.ts                    # Root component (screen logic)
│   │   ├── app.html                  # Template (form, table, checkout)
│   │   ├── app.css                   # Root component styles
│   │   ├── app.config.ts             # App providers (router, HttpClient, zone)
│   │   └── app.routes.ts             # Routes (currently empty)
│   ├── index.html
│   ├── main.ts                       # Angular app bootstrap
│   └── styles.css                    # Global styles
├── public/
│   └── favicon.ico
├── angular.json                      # Angular CLI/build configuration
├── package.json
└── tsconfig*.json
```

### Data models

**`VmItem`** — represents a cart product:

```ts
interface VmItem {
  id?: number;
  name: string;
  amount: number;   // unit price
  quantity: number;
}
```

**`VmResult`** — standard response envelope expected from the internal API:

```ts
interface VmResult {
  data: object;
  message: string;
  friendlyErrorMessage: string;
  stackTrace: string;
}
```

### API configuration

The internal API URL is hardcoded in `src/app/services/supermarket.ts`:

```ts
private readonly apiUrl = 'https://localhost:7256';
private readonly baseUrl = `${this.apiUrl}/api/Supermarket`;
```

To point to your own backend, adjust `apiUrl` per environment (dev/staging/production). As a future improvement, this value should be extracted into Angular's `environment.ts` files.

Endpoints consumed by the frontend:

| Method | Route | Action |
|---|---|---|
| `GET` | `/api/Supermarket/GetItems` | List all products |
| `GET` | `/api/Supermarket/GetItemById/{id}` | Get a product by id |
| `POST` | `/api/Supermarket/AddItem` | Create a new product |
| `PUT` | `/api/Supermarket/UpdateItem` | Update an existing product |
| `DELETE` | `/api/Supermarket/DeleteItem?idItem={id}` | Delete a product |

> The internal API (backend) must be running and reachable at the configured URL, and must allow CORS for the frontend origin (`http://localhost:4200` in development).

Additionally, the checkout screen consumes the public **ViaCEP** API (`https://viacep.com.br/ws/{cep}/json/`) to auto-fill the address from the entered ZIP code.

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ (LTS recommended)
- [Angular CLI](https://angular.dev/tools/cli) 20.x (`npm i -g @angular/cli`, optional — `package.json` scripts already use the local version)
- The internal API (backend) running and reachable

### Installation

```bash
git clone https://github.com/gabrielhsx30/supermarket.git
cd supermarket
npm install
```

### Running in development

```bash
npm start
# or
ng serve
```

Navigate to `http://localhost:4200/`. The app reloads automatically on source changes.

> Make sure the backend (internal API) is running at `https://localhost:7256` (or adjust the URL in `supermarket.ts`) before using the app — without it, listing/creating/editing/deleting products will not work.

### Production build

```bash
npm run build
```

Build artifacts are generated in `dist/`.

### Tests

```bash
npm test
```

Runs unit tests with Karma + Jasmine.

### Available scripts

| Script | Description |
|---|---|
| `npm start` | Starts the dev server (`ng serve`) |
| `npm run start:demo` | Starts the app with an in-memory fake API (no backend needed) |
| `npm run build` | Generates the production build |
| `npm run build:demo` | Generates the demo build in `dist/demo` |
| `npm run watch` | Watch-mode build (development configuration) |
| `npm test` | Runs unit tests |

### Known limitations / next steps

- The API URL is hardcoded in `supermarket.ts`; migrating it to `environment.ts` is recommended.
- `VmResult.data` is typed as a generic `object` — it could be typed as `VmItem[]` for better type safety.
- There is no authentication/authorization handling in the internal API communication.
- Checkout completion (`confirmPurchase`) only simulates the order (via an on-screen message): it removes the cart items from the API (`DeleteItem`) but does not send checkout data to any backend.

---

## 📄 Licença / License

Projeto pessoal de estudo — sem licença definida. / Personal learning project — no license defined yet.
