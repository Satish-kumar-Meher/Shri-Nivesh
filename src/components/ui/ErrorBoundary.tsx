import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './ErrorState';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Error handled cleanly via fallback UI without leaking internals to the user
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-xl px-4 py-20">
          <ErrorState
            title="Something went wrong"
            message="An unexpected error occurred while displaying this view. Please reload or return to the homepage."
            onRetry={() => {
              this.setState({ hasError: false });
              window.location.assign('/');
            }}
          />
        </div>
      );
    }

    return this.props.children;
  }
}
