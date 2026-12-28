export function PhoneFrame({
  src,
  alt,
  priority = false,
  className,
}: {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={className ? `phone-shell ${className}` : 'phone-shell'}>
      <div className="phone-screen">
        <img
          src={src}
          alt={alt}
          width={720}
          height={1600}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : undefined}
          draggable={false}
        />
        <div className="phone-glare" aria-hidden="true" />
      </div>
    </div>
  );
}
