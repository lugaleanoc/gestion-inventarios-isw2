export default function Aviso({ tipo = "error", children }) {
  if (!children) return null;
  return <div className={`aviso ${tipo}`}>{children}</div>;
}
