import styles from './Logo.module.css';

type LogoProps = {
  size: 'small' | 'large';
  className?: string;
};

export default function Logo({ size, className = '' }: LogoProps) {
  return <span className={`logo ${styles[size]} ${className}`}>Аффекта</span>;
}
