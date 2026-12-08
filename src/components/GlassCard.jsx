export default function GlassCard({ className = '', children, ...rest }) {
  return (
    <div className={`glass rounded-3xl p-5 md:p-6 ${className}`} {...rest}>
      {children}
    </div>
  )
}
