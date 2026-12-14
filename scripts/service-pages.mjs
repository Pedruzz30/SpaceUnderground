// Indexable service pages. Deliberately static: no database, tracking or
// framework needed to read an offer. Pricing remains on the commercial home.
export const SERVICE_PAGES = [
  {
    route: "servicos/sites/",
    title: "Criação de sites e experiências digitais",
    description: "Landing pages, portfólios, sites institucionais e e-commerce desenvolvidos sob medida pela Space Underground.",
    intro: "Uma presença digital precisa comunicar o que sua marca faz, funcionar em qualquer tela e ajudar o visitante a tomar uma decisão.",
    features: [
      ["Landing pages e portfólios", "Apresentação de serviços, campanhas e trabalhos com foco em clareza e conversão."],
      ["Sites institucionais", "Arquitetura de conteúdo, identidade visual, experiência responsiva e estrutura de SEO."],
      ["E-commerce", "Catálogo, experiência de compra e integrações definidos conforme a operação do negócio."],
    ],
  },
  {
    route: "servicos/sistemas/",
    title: "Desenvolvimento de sistemas web sob medida",
    description: "Sistemas web, dashboards, portais e ferramentas operacionais projetados de acordo com os processos do seu negócio.",
    intro: "Organize dados, processos e acessos em uma ferramenta que faça sentido para a sua operação, em vez de adaptar seu trabalho a uma solução genérica.",
    features: [
      ["Portais e painéis", "Visualização de informações, fluxos internos e interfaces administrativas."],
      ["Banco de dados e autenticação", "Modelagem, controle de acesso e integrações adequados aos requisitos de cada projeto."],
      ["Evolução e manutenção", "Planejamento de entregas, testes e operação contínua conforme o escopo contratado."],
    ],
  },
  {
    route: "servicos/automacao/",
    title: "Automação, integrações e inteligência artificial",
    description: "Automações de processos, integrações entre sistemas e soluções de inteligência artificial aplicada ao negócio.",
    intro: "Reduza tarefas repetitivas e conecte ferramentas que hoje exigem trabalho manual. Inteligência artificial entra quando existe um problema real a resolver.",
    features: [
      ["Automação de processos", "Fluxos, alertas e sincronizações voltados às tarefas que consomem tempo da equipe."],
      ["Integrações", "Conexão entre APIs, sistemas e fontes de dados, considerando segurança e confiabilidade."],
      ["IA aplicada", "Assistentes e ferramentas inteligentes com escopo, limites e critérios de validação definidos."],
    ],
  },
];

const escape = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const SERVICE_PAGE_STYLE = `
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#080808;color:#f2f2ee}
*{box-sizing:border-box}body{margin:0;line-height:1.65}a{color:inherit}a:focus-visible{outline:2px solid #c6ff00;outline-offset:5px}
header,main,footer{max-width:1080px;margin:auto;padding:24px clamp(20px,5vw,72px)}header{display:flex;align-items:center;justify-content:space-between;gap:20px;border-bottom:1px solid #303030}header a{text-decoration:none;font-weight:750}main{padding-top:clamp(44px,8vw,108px);padding-bottom:64px}h1{font-size:clamp(2.3rem,6vw,5.2rem);line-height:1.04;letter-spacing:-.055em;margin:.4em 0;max-width:900px}h2{font-size:1.5rem;line-height:1.2}p{max-width:68ch;color:#b9b9b9} .label{font-family:monospace;color:#c6ff00;letter-spacing:.14em;text-transform:uppercase}.features{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:16px;margin:38px 0}.features article{border:1px solid #343434;padding:22px}.cta{display:inline-block;padding:14px 22px;background:#c6ff00;color:#080808;font-weight:700;text-decoration:none;margin:20px 0}.other{display:flex;flex-wrap:wrap;gap:16px;margin-top:48px}footer{border-top:1px solid #303030;color:#b9b9b9} @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
`;

export function renderServicePage(page, { siteUrl, siteName, ogImage }) {
  const canonical = new URL(page.route, siteUrl).href;
  const title = page.title + " | " + siteName;
  const home = "../../";
  const features = page.features.map(([heading, copy]) => `<article><h2>${escape(heading)}</h2><p>${escape(copy)}</p></article>`).join("");
  const other = SERVICE_PAGES.filter((item) => item.route !== page.route)
    .map((item) => `<a href="${escape(home + item.route)}">${escape(item.title)}</a>`).join("");
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title><meta name="description" content="${escape(page.description)}"><link rel="canonical" href="${escape(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:url" content="${escape(canonical)}"><meta property="og:image" content="${escape(new URL(ogImage, siteUrl).href)}"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#080808"><link rel="icon" href="${home}favicon.svg"><link rel="stylesheet" href="../../service-pages.css"></head>
<body><header><a href="${home}">SPACE UNDERGROUND</a><a href="${home}#services">Serviços</a></header><main><p class="label">Estúdio digital / Serviços</p><h1>${escape(page.title)}</h1><p>${escape(page.intro)}</p><div class="features">${features}</div><a class="cta" href="${home}?service=${escape(page.route.split("/")[1])}#project-request">Solicitar uma proposta</a><p>O valor e o prazo finais são definidos após entender as necessidades do projeto.</p><nav class="other" aria-label="Outros serviços">${other}</nav></main><footer>SPACE UNDERGROUND — Estúdio digital independente · <a href="${home}#work">Ver projetos</a></footer></body></html>`;
}
