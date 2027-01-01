import { Component, type ErrorInfo, type ReactNode } from 'react';

// Без этого любая ошибка отрисовки оставляет пустой экран.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Ошибка экрана:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-display text-2xl text-foreground">Что-то сломалось</h1>
        <p className="text-sm text-muted-foreground">Сохранённые оценки и списки на месте. Обновите страницу.</p>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          Обновить
        </button>
      </div>
    );
  }
}
