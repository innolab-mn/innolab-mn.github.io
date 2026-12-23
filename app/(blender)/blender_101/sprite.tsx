type Props = { src: string; label: string; columns: number; column: number; rows?: number; row?: number };

const share = (index: number, count: number) => (count > 1 ? (index / (count - 1)) * 100 : 0);

// Олон рендерийг нэг файлд эгнүүлсэн тул алхам солиход зураг анивчихгүй.
export default function Sprite({ src, label, columns, column, rows = 1, row = 0 }: Props) {
  return (
    <div
      className="sprite" role="img" aria-label={label}
      style={{ backgroundImage: `url(${src})`, backgroundSize: `${columns * 100}% ${rows * 100}%`, backgroundPosition: `${share(column, columns)}% ${share(row, rows)}%` }}
    />
  );
}
