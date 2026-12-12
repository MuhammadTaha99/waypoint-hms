import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Modal } from './ui.jsx';
import { FieldInput } from './ResourcePage.jsx';
import { checkField, validateForm } from '../utils/validate.js';

// useAsk()(title, fields, defaults) -> Promise<values | null>   (a tiny reusable form dialog)
const Ctx = createContext(null);
export function AskProvider({ children }) {
  const [st, setSt] = useState(null); const resolver = useRef(null);
  const ask = useCallback((title, fields, defaults = {}, submitLabel = 'Confirm') => new Promise((res) => { resolver.current = res; setSt({ title, fields, values: defaults, submitLabel }); }), []);
  const close = (v) => { resolver.current?.(v); setSt(null); };
  const submit = (e) => { e.preventDefault(); const errors = validateForm(st.fields, st.values); if (Object.keys(errors).length) return setSt((s) => ({ ...s, errors })); close(st.values); };
  return (
    <Ctx.Provider value={ask}>{children}
      {st && <Modal title={st.title} onClose={() => close(null)}>
        <form noValidate onSubmit={submit} className="stack" style={{ gap: 14 }}>
          {st.fields.map((f) => <FieldInput key={f.name} f={f} values={st.values} error={st.errors?.[f.name]} onBlur={(k) => setSt((s) => ({ ...s, errors: { ...(s.errors || {}), [k]: checkField(f, s.values[k], s.values) } }))} set={(k, v) => setSt((s) => ({ ...s, values: { ...s.values, [k]: v }, errors: { ...(s.errors || {}), [k]: '' } }))} />)}
          <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={() => close(null)}>Cancel</button><button className="btn primary">{st.submitLabel}</button></div>
        </form>
      </Modal>}
    </Ctx.Provider>
  );
}
export const useAsk = () => useContext(Ctx);
