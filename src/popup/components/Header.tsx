export function Header() {
  return (
    <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
      <img src="/icons/icon-128.png" alt="" className="size-9 shrink-0" />
      <div>
        <h1 className="text-base leading-5 font-semibold text-ink">Steam PKR Converter</h1>
        <p className="text-xs text-muted">Steam prices in Pakistani rupees</p>
      </div>
    </header>
  );
}
