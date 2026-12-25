const services = [
  { name: 'Revisão completa', detail: 'Desmontar, lavar, lubrificar e regular', price: 'R$ 480', time: '3 semanas' },
  { name: 'Troca de vidro', detail: 'Mineral, cortado na curva original', price: 'R$ 160', time: '5 dias' },
  { name: 'Mola nova', detail: 'Quando a corda não firma ou estala', price: 'R$ 290', time: '2 semanas' },
  { name: 'Eixo de balanço', detail: 'Torneado aqui, para relógio que caiu', price: 'R$ 620', time: '5 semanas' },
];

const log = [
  ['Entrada', 'Parado. Óleo seco na roda de centro, vidro riscado.'],
  ['Desmontagem', 'Mola cansada. Rubis inteiros. Um parafuso não era dele.'],
  ['Limpeza', 'Três banhos. A inscrição de 1931 na caixa apareceu e ficou.'],
  ['Montagem', 'Mola nova, parafuso refeito, ponteiros originais.'],
  ['Regulagem', 'Adiantava quatro minutos por dia. Hoje, oito segundos.'],
];

export const Workshop = () => (
  <section className="paper workshop" id="oficina" aria-labelledby="workshop-title">
    <div className="ledger">
      <header>
        <h2 id="workshop-title">Cada relógio tem a sua ficha.</h2>
        <p>Ela vai junto na caixa. Esta é a do Ferroviário, de 1912.</p>
      </header>
      <dl>
        {log.map(([step, note]) => (
          <div key={step}>
            <dt>{step}</dt>
            <dd>{note}</dd>
          </div>
        ))}
      </dl>
    </div>
    <div className="services">
      <h3>Tem um relógio parado na gaveta?</h3>
      <p>Traga. O orçamento é feito na sua frente, com ele aberto. Se não valer a pena, a gente diz.</p>
      <table>
        <caption className="visually-hidden">Serviços da oficina, preço e prazo</caption>
        <thead>
          <tr><th scope="col">Serviço</th><th scope="col">Prazo</th><th scope="col">A partir de</th></tr>
        </thead>
        <tbody>
          {services.map((s) => (
            <tr key={s.name}>
              <th scope="row">{s.name}<small>{s.detail}</small></th>
              <td>{s.time}</td>
              <td>{s.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
