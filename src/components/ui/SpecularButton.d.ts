import type { ButtonHTMLAttributes, ReactElement } from "react";

interface SpecularButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: "sm" | "md" | "lg";
  radius?: number;
}

export default function SpecularButton(props: SpecularButtonProps): ReactElement;
