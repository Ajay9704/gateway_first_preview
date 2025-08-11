import { APIDocumentation } from '@/components/Docs/APIDocumentation'

interface PageProps {
  params: {
    apiId: string
  }
}

export async function generateMetadata({ params }: PageProps) {
  return {
    title: `${params.apiId} API Documentation - API Portal`,
    description: `Interactive documentation for the ${params.apiId} API`,
  }
}

export default function APIDocsPage({ params }: PageProps) {
  return <APIDocumentation apiId={params.apiId} />
}