'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { SegmentError } from '@/shared/components/feedback/segment-error';

interface ErrorBoundaryProps {
  children: ReactNode;
  title?: string;
  description?: string;
}

interface ErrorBoundaryState {
  error: (Error & { digest?: string }) | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const refId = `ERR-${Date.now().toString(36).toUpperCase()}`;
    return {
      error: Object.assign(error, {
        digest: (error as { digest?: string }).digest ?? refId,
      }),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[ErrorBoundary]', error.message, info.componentStack);
    }
  }

  private handleReset = () => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (this.state.error) {
      return (
        <SegmentError
          error={this.state.error}
          reset={this.handleReset}
          title={this.props.title}
          description={this.props.description}
        />
      );
    }
    return this.props.children;
  }
}
