import { formatPrice, watches, type Watch } from '../data/watches';

export const Collection = ({ selected, onSelect }: { selected: Watch; onSelect: (watch: Watch) => void }) => (
  <section className="collection" id="colecao" data-scene aria-labelledby="collection-title">
    <div className="beat" data-beat="colecao" data-hold="0.24">
      <div className="copy">
        <h2 id="collection-title">Quatro na vitrine.</h2>
        <p>Um de cada. Escolha e ele vem para a mesa.</p>
        <fieldset className="options">
          <legend className="visually-hidden">Relógio</legend>
          {watches.map((watch) => (
            <label key={watch.id}>
              <input
                type="radio"
                name="vitrine"
                value={watch.id}
                checked={watch.id === selected.id}
                onChange={() => onSelect(watch)}
              />
              <span className="swatch" style={{ '--metal': watch.look.metal, '--dial': watch.look.dial } as React.CSSProperties} />
              <span className="name">{watch.name}<small>{watch.metal}, {watch.year}</small></span>
              <span className="price">{formatPrice(watch.price)}</span>
            </label>
          ))}
        </fieldset>
        <div className="story" aria-live="polite">
          <p>{selected.story}</p>
          <p className="facts">{selected.origin}. {selected.size}. Varia até {selected.rate}.</p>
        </div>
        <a className="button" href="#gravacao">Gravar e reservar</a>
      </div>
    </div>
  </section>
);
