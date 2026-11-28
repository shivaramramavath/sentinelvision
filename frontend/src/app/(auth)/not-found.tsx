import { NotFoundView } from '@/shared/components/feedback/not-found-view';

export default function AuthNotFound() {
  return (
    <NotFoundView
      title="Page not found"
      description="The requested authentication page does not exist."
      homeHref="/login"
    />
  );
}
