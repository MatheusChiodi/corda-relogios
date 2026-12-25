const point = (hour: number, r: number) => {
  const a = (hour / 12) * Math.PI * 2 - Math.PI / 2;
  return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r].map((v) => v.toFixed(2)).join(' ');
};

/** Opening hours drawn on a dial: ten in the morning to six in the evening. */
const HoursDial = () => (
  <svg viewBox="0 0 200 200" className="hours-dial" role="img" aria-label="Mostrador com o horário da loja: das 10h às 18h">
    <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d={`M${point(10, 82)}A82 82 0 1 1 ${point(6, 82)}`} fill="none" stroke="#b07f2c" strokeWidth="13" />
    {Array.from({ length: 60 }, (_, i) => (
      <path key={i} d={`M${point(i / 5, i % 5 ? 91 : 88)}L${point(i / 5, 94)}`} stroke="currentColor" strokeWidth={i % 5 ? 0.7 : 2} />
    ))}
    {Array.from({ length: 12 }, (_, i) => {
      const [x, y] = point(i + 1, 62).split(' ');
      return <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central">{i + 1}</text>;
    })}
    <path d={`M100 100L${point(10, 40)}M100 100L${point(12, 54)}`} stroke="#24407f" strokeWidth="3" strokeLinecap="round" />
    <circle cx="100" cy="100" r="4.5" fill="#24407f" />
  </svg>
);

export const Shop = () => (
  <section className="paper shop" id="loja" aria-labelledby="shop-title">
    <HoursDial />
    <div>
      <h2 id="shop-title">Venha ouvir antes de comprar.</h2>
      <p>Encostar o relógio no ouvido ainda é o melhor teste. A bancada fica na frente da loja, atrás do vidro.</p>
      <dl>
        <div><dt>Aberto</dt><dd>Terça a sábado, das 10h às 18h</dd></div>
        <div><dt>Endereço</dt><dd>Travessa do Pêndulo, 12, Vila das Horas<small>Endereço fictício, como a loja</small></dd></div>
        <div><dt>Garantia</dt><dd>Um ano para a máquina. A primeira regulagem é por nossa conta.</dd></div>
      </dl>
      <a className="button dark" href="#colecao">Escolher um relógio</a>
    </div>
  </section>
);
