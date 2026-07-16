# roleta-experimental

Uma roleta de sorteio simples, feita em HTML, CSS e JavaScript puro (sem
dependências, sem build). Você digita os nomes ou itens que quer sortear,
gira a roleta e ela sorteia um vencedor com uma animação suave e som
sincronizado.

## ✨ Funcionalidades

- **Participantes personalizados** — adicione, edite e remova itens
  livremente pela interface. Nada de listas fixas no código.
- **Validação de nomes** — cada nome precisa ter entre 3 e 30 caracteres,
  aceita letras acentuadas e espaços, mas não números ou símbolos. Mensagens
  de erro amigáveis guiam o usuário.
- **Roleta desenhada em SVG** — as faixas e os textos são gerados
  dinamicamente conforme a quantidade de itens, sempre centralizados,
  alinhados à faixa e com o tamanho da fonte ajustado automaticamente.
- **Giro realista** — aceleração e desaceleração suaves, sem travamentos ou
  pulos, sempre parando exatamente sobre o item sorteado.
- **Áudio sincronizado** — o som de giro começa junto com o movimento e para
  automaticamente quando a roleta para; o som de vitória toca uma única vez,
  no momento exato do resultado.
- **Histórico de sorteios** — todos os vencedores ficam registrados com data
  e hora, com opção de limpar o histórico.
- **Responsivo** — funciona em desktop, tablet e celular (Android e iPhone).

## 🚀 Como usar

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` no navegador (não precisa de servidor nem
   instalação).
3. Digite um nome no campo "Adicionar participante" e clique em **Adicionar**
   (ou aperte Enter).
4. Repita até ter pelo menos 2 participantes.
5. Clique em **Girar roleta** e aguarde o resultado.

## 📁 Estrutura do projeto

```
├── index.html   # Estrutura da página
├── style.css    # Estilo visual (tema "carnaval noturno")
├── script.js    # Toda a lógica: itens, roleta, validação, áudio e histórico
├── audio.mp3    # Som de giro da roleta
└── README.md
```

## 🛠️ Detalhes técnicos

- **Roleta em SVG**, não em `conic-gradient` com `<div>`s posicionadas
  manualmente — isso permite calcular a geometria exata de cada faixa e
  girar o texto para acompanhar o ângulo dela, em vez de tentar "empurrar"
  texto por cima de um fundo CSS.
- **Cálculo de rotação sem saltos**: a cada giro, o app soma graus à rotação
  acumulada da roleta (nunca reseta para 0), então o ponteiro sempre avança
  suavemente, sem pular de posição entre um sorteio e outro.
- **Som de giro e de vitória controlados pelo tempo real da animação** —
  usando o evento `transitionend` do CSS (com um `setTimeout` de segurança
  como respaldo), o som de giro é interrompido exatamente quando a roleta
  para, e o som de vitória (gerado via Web Audio API, sem depender de
  arquivo externo) toca uma única vez nesse momento.
- **Nenhuma biblioteca externa** além das fontes do Google Fonts.

## 🎨 Identidade visual

O visual remete a um "carnaval noturno": fundo em tons de índigo profundo,
painéis em formato de bilhete de papel e um selo dourado como cor de
destaque, com o resultado exibido como um ticket rasgado que "cai" na tela.

## 📄 Licença

Este projeto está sob a licença descrita em [LICENSE](LICENSE).
