interface SearchFiltersProps {
  categories: string[]
  statuses: string[]
  selectedCategory: string
  selectedStatus: string
  onCategoryChange: (category: string) => void
  onStatusChange: (status: string) => void
}

export function SearchFilters({
  categories,
  statuses,
  selectedCategory,
  selectedStatus,
  onCategoryChange,
  onStatusChange,
}: SearchFiltersProps) {
  return (
    <div className="space-y-6">
      {/* Category Filter */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Categories</h3>
        <div className="space-y-2">
          {categories.map((category) => (
            <label key={category} className="flex items-center">
              <input
                type="radio"
                name="category"
                value={category}
                checked={selectedCategory === category}
                onChange={(e) => onCategoryChange(e.target.value)}
                className="w-4 h-4 text-primary-600 border-gray-300 focus:ring-primary-500"
              />
              <span className="ml-3 text-sm text-gray-700 capitalize">
                {category === 'all' ? 'All Categories' : category}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Status Filter */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Status</h3>
        <div className="space-y-2">
          {statuses.map((status) => (
            <label key={status} className="flex items-center">
              <input
                type="radio"
                name="status"
                value={status}
                checked={selectedStatus === status}
                onChange={(e) => onStatusChange(e.target.value)}
                className="w-4 h-4 text-primary-600 border-gray-300 focus:ring-primary-500"
              />
              <span className="ml-3 text-sm text-gray-700 capitalize flex items-center">
                {status === 'all' ? 'All Status' : status}
                {status !== 'all' && (
                  <span className={`ml-2 w-2 h-2 rounded-full ${
                    status === 'active' ? 'bg-green-500' :
                    status === 'beta' ? 'bg-yellow-500' :
                    'bg-red-500'
                  }`} />
                )}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Stats</h3>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Total APIs</span>
            <span className="font-medium text-gray-900">6</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Active</span>
            <span className="font-medium text-green-600">5</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Beta</span>
            <span className="font-medium text-yellow-600">1</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Total Endpoints</span>
            <span className="font-medium text-gray-900">140</span>
          </div>
        </div>
      </div>
    </div>
  )
}