export const initialState = Object.freeze({ version: 0, elements: {}, history: [] });

const fail = (error) => ({ ok: false, error });
const success = (elements) => ({ ok: true, elements });
const isId = (id) => typeof id === 'string' && id.length > 0 && id.length <= 64;
const isCoord = (n) => Number.isFinite(n) && n >= 0 && n <= 5000;
const exists = (state, id) => Object.hasOwn(state.elements, id);

// Una función para cada acción sobre las notas
const handlers = {
  create: (state, { id, x, y, text }) => {
    if (exists(state, id)) return fail('El elemento ya existe');
    if (!isCoord(x) || !isCoord(y)) return fail('Posición inválida');
    if (typeof text !== 'string' || text.length > 200) return fail('Texto inválido');
    return success({ ...state.elements, [id]: { id, x, y, text } });
  },
  move: (state, { id, x, y }) => {
    if (!exists(state, id)) return fail('El elemento no existe');
    if (!isCoord(x) || !isCoord(y)) return fail('Posición inválida');
    return success({ ...state.elements, [id]: { ...state.elements[id], x, y } });
  },
  delete: (state, { id }) => {
    if (!exists(state, id)) return fail('El elemento no existe');
    const { [id]: removed, ...rest } = state.elements;
    return success(rest);
  },
};

// Recibe el estado y una operación; devuelve un estado nuevo o un error
export const applyOperation = (state, op, { user, at }) => {
  if (!op || !Object.hasOwn(handlers, op.type)) return fail('Operación desconocida');
  if (!isId(op.id)) return fail('Id inválido');

  const result = handlers[op.type](state, op);
  if (!result.ok) return result;

  const version = state.version + 1;
  const entry = { version, user, at, type: op.type, id: op.id };
  return {
    ok: true,
    entry,
    state: { version, elements: result.elements, history: [...state.history, entry] },
  };
};