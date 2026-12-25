import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Booking } from './components/Booking';
import { Collection } from './components/Collection';
import { PageClock } from './components/PageClock';
import { Shop } from './components/Shop';
import { Workshop } from './components/Workshop';
import { watches } from './data/watches';
import { hasWebGL } from './lib/device';
import { prefersReducedMotion, useSmoothScroll } from './lib/scroll';
import { watchTimeline } from './lib/timeline';
import type { EngravingStyle } from './scene/textures';

const loadStage = () =>
  Promise.all([import('./scene/Stage'), document.fonts.load('400 40px "Bona Nova"'), document.fonts.load('italic 400 40px "Bona Nova"'), document.fonts.load('700 40px "Bona Nova"')]).then(
    ([stage]) => stage
  );
const Stage = lazy(loadStage);

/** If the 3D fails for any reason, the poster stays and the page keeps working. */
class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The scene only draws while one of its sections is on screen and the tab is visible. */
const useSceneActive = () => {
  const [active, setActive] = useState(true);
  useEffect(() => {
    const visible = new Set<Element>();
    const update = () => setActive(visible.size > 0 && !document.hidden);
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      update();
    });
    document.querySelectorAll('[data-scene]').forEach((element) => observer.observe(element));
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return active;
};

/** On portrait screens the text sits below the watch, and leaves before it climbs over it. */
const useTextOffTheWatch = () => {
  useEffect(() => {
    if (!window.matchMedia('(max-width: 799px), (max-aspect-ratio: 95/100)').matches || prefersReducedMotion()) return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-away', e.intersectionRatio < 0.96)),
      { rootMargin: '-34% 0px 0px 0px', threshold: [0, 0.96] }
    );
    document.querySelectorAll('.walk .copy, .inside .copy').forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
};

export const App = () => {
  const [watch, setWatch] = useState(watches[0]);
  const [initials, setInitials] = useState('');
  const [engraving, setEngraving] = useState<EngravingStyle>('italic');
  const [ready, setReady] = useState(false);
  const active = useSceneActive();
  useSmoothScroll();
  useTextOffTheWatch();
  useEffect(watchTimeline, []);

  return (
    <>
      <a className="skip" href="#conteudo">Pular para o conteúdo</a>
      <div className={ready ? 'stage is-ready' : 'stage'} aria-hidden="true">
        <picture className="poster">
          <source media="(max-width: 799px)" srcSet="/poster-mobile.webp" />
          <img src="/poster.webp" alt="" />
        </picture>
        {hasWebGL && (
          <StageBoundary>
            <Suspense fallback={null}>
              <Stage watch={watch} initials={initials} engraving={engraving} active={active} onReady={() => setReady(true)} />
            </Suspense>
          </StageBoundary>
        )}
      </div>

      <div className="layers" aria-hidden="true">
        {['Vidro', 'Ponteiros', 'Mostrador', 'Máquina', 'Caixa'].map((name) => (
          <span key={name} data-layer>{name}</span>
        ))}
      </div>

      <header className="top">
        <a className="brand" href="#abertura" aria-label="Corda, voltar ao início">Corda</a>
        <nav aria-label="Seções">
          <a href="#por-dentro">Por dentro</a>
          <a href="#oficina">Oficina</a>
          <a href="#colecao">Relógios</a>
          <a href="#loja">Loja</a>
        </nav>
      </header>
      <PageClock />

      <main id="conteudo">
        <section className="opening" id="abertura" data-scene data-beat="abertura" data-hold="0.12">
          <div className="copy">
            <h1>Dê corda no dia.</h1>
            <p className="lead">
              Relógios de bolso com mais de noventa anos, desmontados, limpos e regulados na nossa bancada. Role a página:
              os ponteiros andam com você. Volte, e eles voltam.
            </p>
            <div className="actions">
              <a className="button" href="#colecao">Escolher um relógio</a>
              <a className="link" href="#por-dentro">Ver por dentro</a>
            </div>
          </div>
        </section>

        <section className="walk" data-scene aria-label="O relógio de perto">
          <div className="beat" data-beat="mostrador">
            <div className="copy">
              <h2>Esmalte não desbota.</h2>
              <p>
                O branco deste mostrador é vidro moído e assado sobre cobre. Se houver um fio de cabelo no esmalte, ele
                fica: a gente mostra onde está e não pinta por cima.
              </p>
            </div>
          </div>
          <div className="beat" data-beat="coroa">
            <div className="copy">
              <h2>Vinte e poucas voltas, toda manhã.</h2>
              <p>
                Gire a coroa entre o polegar e o indicador até sentir a mola firmar. Dá para um dia inteiro e um pouco da
                madrugada. Não existe bateria para acabar.
              </p>
            </div>
          </div>
          <div className="beat" data-beat="corrente">
            <div className="copy">
              <h2>A corrente vai no colete. Ou no jeans.</h2>
              <p>
                Cada relógio sai com corrente de elos soldados um a um e barra de prender em casa de botão. Aquele bolso
                pequeno da calça foi feito para isto.
              </p>
            </div>
          </div>
        </section>

        <section className="inside" id="por-dentro" data-scene aria-labelledby="inside-title">
          <div className="beat" data-beat="fechado" data-hold="0.1">
            <div className="copy">
              <h2 id="inside-title">Agora, por dentro.</h2>
              <p>Todo relógio que entra aqui é aberto até a última camada. É assim que a gente descobre o que ele precisa.</p>
            </div>
          </div>
          <div className="beat tall" data-beat="camadas" data-hold="0.26">
            <div className="copy">
              <h3>Do vidro à caixa</h3>
              <ul className="plain">
                <li><strong>Vidro</strong> polido, ou trocado por outro da mesma curva.</li>
                <li><strong>Ponteiros</strong> de aço, coloridos no calor e não na tinta.</li>
                <li><strong>Mostrador</strong> lavado, nunca repintado.</li>
                <li><strong>Máquina</strong> separada peça por peça, lavada e lubrificada.</li>
              </ul>
            </div>
          </div>
          <div className="beat" data-beat="engrenagens" data-hold="0.24">
            <div className="copy">
              <h3>Cinco batidas por segundo</h3>
              <p>
                A roda dourada que vai e volta é o balanço. Ela segura a força da mola e solta um dente de cada vez: esse
                é o tique-taque. Os rubis são os mancais, porque pedra lisa gasta menos que metal.
              </p>
            </div>
          </div>
          <div className="beat" data-beat="montagem" data-hold="0.1">
            <div className="copy">
              <h3>E fecha de novo.</h3>
              <p>Depois de montado, ele passa sete dias na bancada sendo comparado com a hora certa. Só então vai para a vitrine.</p>
            </div>
          </div>
        </section>

        <Workshop />
        <Collection selected={watch} onSelect={setWatch} />
        <Booking
          watch={watch}
          initials={initials}
          onInitials={setInitials}
          engraving={engraving}
          onEngraving={setEngraving}
        />
        <Shop />
      </main>

      <footer className="foot">
        <p>
          Marca fictícia. Site criado por <a href="https://www.mchiodi.com">Matheus Chiodi</a>.
        </p>
        <a href="https://www.mchiodi.com/?contato=corda-relogios">Quero um site assim</a>
      </footer>
    </>
  );
};
