import Link from 'next/link'
import { ArrowRight, Clock, Tag } from 'lucide-react'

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

interface APICardProps {
  api: API
}

export function APICard({ api }: APICardProps) {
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
    <div className="card hover:shadow-lg transition-shadow duration-200 group">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getCategoryColor(api.category)}`}>
              {api.category}
            </span>
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(api.status)}`}>
              {api.status}
            </span>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
            {api.name}
          </h3>
          <p className="text-sm text-gray-500 mt-1">Version {api.version}</p>
        </div>
      </div>

      {/* Description */}
      <p className="text-gray-600 text-sm mb-4 line-clamp-3">
        {api.description}
      </p>

      {/* Tags */}
      <div className="flex flex-wrap gap-1 mb-4">
        {api.tags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded-md"
          >
            <Tag className="w-3 h-3 mr-1" />
            {tag}
          </span>
        ))}
        {api.tags.length > 3 && (
          <span className="text-xs text-gray-500">
            +{api.tags.length - 3} more
          </span>
        )}
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
        <div className="flex items-center space-x-4">
          <span>{api.endpoints} endpoints</span>
          <div className="flex items-center space-x-1">
            <Clock className="w-4 h-4" />
            <span>Updated {new Date(api.lastUpdated).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <Link
          href={`/docs/${api.id}`}
          className="text-primary-600 hover:text-primary-700 font-medium text-sm"
        >
          View Docs
        </Link>
        <Link
          href={`/apis/${api.id}`}
          className="inline-flex items-center space-x-1 text-primary-600 hover:text-primary-700 font-medium text-sm group-hover:translate-x-1 transition-transform"
        >
          <span>Explore</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  )
}