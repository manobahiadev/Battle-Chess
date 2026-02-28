# Mosaico Chess - Professional Fighting Game Edition

Um jogo de xadrez inovador que transforma cada captura de peça em uma emocionante luta de boxe profissional, com narração em português, animações dinâmicas e geração de replays em vídeo com IA.

## 🥊 Funcionalidades Principais

*   **Sistema de Batalha Estilo Jogo de Luta:**
    *   Quando uma peça captura outra, o tabuleiro dá lugar a um ringue de boxe.
    *   **Status Únicos:** Cada peça possui atributos de HP (Vida), Força e Velocidade que influenciam o combate.
    *   **Animações Dinâmicas:** As peças executam socos, chutes, ataques aéreos e movimentos especiais.
    *   **Interface Profissional:** Barras de vida (Health Bars), cronômetro, contador de combos e um overlay de controle de videogame (D-pad e botões) que reage aos golpes.
*   **Narração e Efeitos Sonoros:**
    *   Comentarista empolgado narrando a luta em português (PT-BR) com frases criativas e específicas para cada tipo de peça ("Caraca! Que coice!", "Esse bispo está com as preces em dia!").
    *   Efeitos sonoros imersivos para golpes, defesas, especiais e o gongo do ringue.
*   **Replays Cinematográficos com IA:**
    *   Integração com o modelo Veo da Google (via Gemini API) para gerar vídeos de replay épicos da batalha que acabou de acontecer.
*   **Chat por Voz:**
    *   Comunicação em tempo real integrada para os jogadores conversarem durante a partida.

## 🛠️ Tecnologias Utilizadas

*   **Frontend:** React 18, TypeScript, Vite
*   **Estilização:** Tailwind CSS
*   **Animações:** Framer Motion (`motion/react`)
*   **Ícones:** Lucide React
*   **Lógica do Xadrez:** `chess.js`
*   **IA e Vídeo:** `@google/genai` (Gemini e Veo Models)

## 🚀 Como Executar o Projeto

### Pré-requisitos

*   Node.js (versão 18 ou superior)
*   NPM ou Yarn

### Instalação

1.  Clone o repositório ou baixe o código-fonte.
2.  Instale as dependências:
    ```bash
    npm install
    ```

### Configuração de Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto e adicione sua chave de API do Gemini (necessária para a geração de vídeos de replay):

```env
GEMINI_API_KEY=sua_chave_api_aqui
```

### Executando em Ambiente de Desenvolvimento

Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

O aplicativo estará disponível em `http://localhost:3000`.

## 🎮 Como Jogar

1.  Mova as peças normalmente no tabuleiro de xadrez.
2.  Ao realizar uma captura, a tela de batalha será ativada.
3.  Assista à simulação da luta de boxe entre as peças, com base em seus atributos e no resultado da jogada no xadrez.
4.  Após a luta, você pode optar por gerar um vídeo de replay usando IA (requer chave de API configurada).
5.  Use o botão de microfone para ativar o chat por voz (requer permissão do navegador).

## 📝 Notas de Desenvolvimento

*   **Permissões:** O aplicativo solicitará acesso ao microfone para a funcionalidade de chat por voz.
*   **Geração de Vídeo:** A geração de vídeo com o modelo Veo pode levar alguns minutos e requer uma chave de API do Google Cloud com faturamento ativado para o projeto correspondente.

---
*Desenvolvido como uma experiência interativa e imersiva de xadrez.*
