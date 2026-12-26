import "./SpecularButton.css";

export default function SpecularButton({
  children = "Get Started", size = "sm", radius = 9, type = "button",
  className = "", style, ...buttonProps
}) {
  return (
    <button
      {...buttonProps}
      type={type}
      className={`specular-button specular-button--${size} ${className}`}
      style={{ borderRadius: radius, ...style }}
    >
      {children}
    </button>
  );
}
