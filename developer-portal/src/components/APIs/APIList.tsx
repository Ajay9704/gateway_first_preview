import Link from 'next/link'
import { ArrowRight, Clock, Tag, ExternalLink } from 'lucide-react'

interface API {
  id: string
  name: string
  description: string
  version: string
  category: string
  endpoints: number
  status: 'active' | 'deprecated' | 'beta'
  tags: string[]
  lastUpdated: string
}

interface APIListProps {
  apis: API[]
}

export function APIList({ apis }: APIListProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800'
      case 'beta':
        return 'bg-yellow-100 text-yellow-800'
      case 'deprecated':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getCategoryColor = (category: string) => {
    const colors = {
      'Authentication': 'bg-blue-100 text-blue-800',
      'Analytics': 'bg-purple-100 text-purple-800',
      'Payments': 'bg-green-100 text-green-800',
      'Data': 'bg-orange-100 text-orange-800',
      'Communication': 'bg-pink-100 text-pink-800',
      'Storage': 'bg-indigo-100 text-indigo-800',
    }
    return colors[category as keyof typeof colors] || 'bg-gray-100 text-gray-800'
  }

  return (
    <div className="space-y-4">
      {apis.map((api) => (
        <div key={api.id} className="card hover:shadow-lg transition-shadow duration-200 group">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
            {/* Main Content */}
            <div className="flex-1 lg:pr-8">
              <div className="flex items-center space-x-3 mb-3">
                <h3 className="text-xl font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                  {api.name}
                </h3>
                <span className="text-sm text-gray-500">v{api.version}</span>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${getCategoryColor(api.category)}`}>
                  {api.category}
                </span>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(api.status)}`}>
                  {api.status}
                </span>
              </div>

              <p className="text-gray-600 mb-4">
                {api.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                <span>{api.endpoints} endpoints</span>
                <div className="flex items-center space-x-1">
                  <Clock className="w-4 h-4" />
                  <span>Updated {new Date(api.lastUpdated).toLocaleDateString()}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {api.tags.slice(0, 4).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded-md"
                    >
                      <Tag className="w-3 h-3 mr-1" />
                      {tag}
                    </span>
                  ))}
                  {api.tags.length > 4 && (
                    <span className="text-xs text-gray-500">
                      +{api.tags.length - 4} more
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center space-x-4 mt-4 lg:mt-0 lg:flex-shrink-0">
              <Link
                href={`/docs/${api.id}`}
                className="inline-flex items-center space-x-1 text-gray-600 hover:text-primary-600 font-medium text-sm transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Docs</span>
              </Link>
              <Link
                href={`/console?api=${api.id}`}
                className="btn-secondary text-sm"
              >
                Try API
              </Link>
              <Link
                href={`/apis/${api.id}`}
                className="btn-primary inline-flex items-center space-x-1 text-sm group-hover:translate-x-1 transition-transform"
              >
                <span>Explore</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}