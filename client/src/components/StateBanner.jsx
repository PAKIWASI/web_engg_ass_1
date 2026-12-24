export default function StateBanner({ type = "info", message, onRetry }) {
  if (!message) return null;

  return (
    <div className={`banner banner-${type}`} role={type === "error" ? "alert" : "status"}>
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn-secondary btn-small" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
