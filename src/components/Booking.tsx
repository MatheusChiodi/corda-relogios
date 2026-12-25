import { useRef, useState, type FormEvent } from 'react';
import { formatPrice, type Watch } from '../data/watches';
import type { EngravingStyle } from '../scene/textures';

type Props = {
  watch: Watch;
  initials: string;
  onInitials: (value: string) => void;
  engraving: EngravingStyle;
  onEngraving: (value: EngravingStyle) => void;
};

const styles: { id: EngravingStyle; label: string }[] = [
  { id: 'italic', label: 'Cursiva' },
  { id: 'roman', label: 'Romana' },
  { id: 'crossed', label: 'Entrelaçada' },
];

/** Next five days the shop is open (Tuesday to Saturday), starting the day after tomorrow. */
const pickupDays = () => {
  const days: { value: string; label: string }[] = [];
  const date = new Date();
  date.setDate(date.getDate() + 2);
  while (days.length < 5) {
    if (date.getDay() >= 2)
      days.push({
        value: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
        label: date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }),
      });
    date.setDate(date.getDate() + 1);
  }
  return days;
};

type Errors = Partial<Record<'name' | 'contact' | 'day', string>>;

const validContact = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) || (/^[\d\s()+-]+$/.test(value) && /^(55)?\d{10,11}$/.test(value.replace(/\D/g, '')));

export const Booking = ({ watch, initials, onInitials, engraving, onEngraving }: Props) => {
  const [days] = useState(pickupDays);
  const [form, setForm] = useState({ name: '', contact: '', day: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  const change = (field: keyof typeof form, value: string) => {
    setForm({ ...form, [field]: value });
    if (errors[field]) setErrors({ ...errors, [field]: undefined });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (form.name.trim().length < 2) found.name = 'Escreva seu nome.';
    if (!validContact(form.contact.trim())) found.contact = 'Escreva um e-mail ou um telefone com DDD.';
    if (!form.day) found.day = 'Escolha o dia da retirada.';
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setDone(true);
    requestAnimationFrame(() => doneRef.current?.focus());
  };

  const day = days.find((d) => d.value === form.day)?.label;
  const problem = (field: keyof Errors) =>
    errors[field] ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` } : {};
  const message = (field: keyof Errors) =>
    errors[field] && <span className="error" id={`${field}-error`}>{errors[field]}</span>;

  return (
    <section className="booking" id="gravacao" data-scene aria-labelledby="engrave-title">
      <div className="beat" data-beat="gravacao" data-hold="0.3">
        <div className="copy">
          <h2 id="engrave-title">A tampa é sua.</h2>
          <p>Até três letras, abertas a buril no metal. Já está incluído no preço.</p>
          <label className="field initials">
            Iniciais
            <input
              value={initials}
              onChange={(e) => onInitials(e.target.value.toLocaleUpperCase('pt-BR').replace(/[^A-ZÀ-Ý]/g, '').slice(0, 3))}
              placeholder="ABC"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </label>
          <fieldset className="styles">
            <legend>Letra</legend>
            {styles.map((s) => (
              <label key={s.id}>
                <input type="radio" name="letra" checked={engraving === s.id} onChange={() => onEngraving(s.id)} />
                <span className={`sample ${s.id}`}>{s.label}</span>
              </label>
            ))}
          </fieldset>
          <a className="button" href="#reserva">Reservar</a>
        </div>
      </div>

      <div className="beat" id="reserva" data-beat="reserva" data-hold="0.3">
        <div className="copy">
          {done ? (
            <div className="done">
              <h2 tabIndex={-1} ref={doneRef}>Separado, {form.name.trim().split(' ')[0]}.</h2>
              <p>
                {watch.name}, {watch.year}, {initials ? `com ${initials} na tampa` : 'com a tampa lisa'}. Retirada na{' '}
                {day}, das 10h às 18h. Você paga {formatPrice(watch.price)} na loja, depois de ver o relógio andando.
              </p>
              <p className="notice">Esta é uma demonstração: nada foi enviado, cobrado ou guardado.</p>
              <button className="button" type="button" onClick={() => setDone(false)}>Mudar a reserva</button>
            </div>
          ) : (
            <>
              <h2>Quando você vem buscar?</h2>
              <p className="summary">
                {watch.name}, {watch.year}. {initials ? `Gravação ${initials}.` : 'Tampa lisa, sem gravação.'}{' '}
                {formatPrice(watch.price)}, pagos na retirada.
              </p>
              <form ref={formRef} onSubmit={submit} noValidate>
                <label className="field">
                  Nome
                  <input name="name" autoComplete="name" value={form.name} onChange={(e) => change('name', e.target.value)} {...problem('name')} />
                  {message('name')}
                </label>
                <label className="field">
                  E-mail ou telefone
                  <input name="contact" value={form.contact} onChange={(e) => change('contact', e.target.value)} {...problem('contact')} />
                  {message('contact')}
                </label>
                <label className="field">
                  Dia da retirada
                  <select name="day" value={form.day} onChange={(e) => change('day', e.target.value)} {...problem('day')}>
                    <option value="">Escolha um dia</option>
                    {days.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </select>
                  {message('day')}
                </label>
                <button className="button" type="submit">Reservar {watch.name}</button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
