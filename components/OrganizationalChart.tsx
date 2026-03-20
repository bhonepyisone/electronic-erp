import React, { useMemo } from 'react';
import type { AppStore, User } from '../types';

// Simple tree node structure for org chart
interface OrgNode {
  user: User;
  children: OrgNode[];
}

interface OrganizationalChartProps {
  store: AppStore;
  embedded?: boolean;
}

const OrganizationalChart: React.FC<OrganizationalChartProps> = ({ store, embedded }) => {
  const { users } = store;

  // Build organizational hierarchy
  const orgHierarchy = useMemo(() => {
    // Create a map of users by ID for easy lookup
    const userMap = new Map<string, User>();
    users.forEach(user => userMap.set(user.id, user));
    
    // Create a map to hold our org nodes
    const nodeMap = new Map<string, OrgNode>();
    
    // Create nodes for all users
    users.forEach(user => {
      nodeMap.set(user.id, {
        user,
        children: []
      });
    });
    
    // For this simple implementation, we'll create a basic hierarchy
    // In a real application, you would have a managerId field on users
    // For now, we'll organize by role hierarchy:
    // super-admin -> admin/business-owner -> staff
    
    const rootNode: OrgNode = {
      user: {
        id: 'root',
        name: 'Organization',
        username: '',
        role: 'super-admin'
      } as User,
      children: []
    };
    
    // Group users by role
    const superAdmins = users.filter(u => u.role === 'super-admin');
    const admins = users.filter(u => u.role === 'admin');
    const businessOwners = users.filter(u => u.role === 'business-owner');
    const staff = users.filter(u => u.role === 'staff');
    
    // Add super admins as direct children of root
    superAdmins.forEach(superAdmin => {
      const node = nodeMap.get(superAdmin.id);
      if (node) {
        rootNode.children.push(node);
        
        // Add admins and business owners as children of super admins
        [...admins, ...businessOwners].forEach(admin => {
          if (!admin.branchId) { // If admin is not branch-specific, they report to super admin
            node.children.push(nodeMap.get(admin.id)!);
          }
        });
        
        // Add branch-specific admins/business owners
        const branchAdmins = [...admins, ...businessOwners].filter(a => a.branchId);
        branchAdmins.forEach(admin => {
          node.children.push(nodeMap.get(admin.id)!);
        });
      }
    });
    
    // Add staff members
    staff.forEach(member => {
      // Find their manager (admin or business owner)
      const manager = [...admins, ...businessOwners].find(
        m => !member.branchId || m.branchId === member.branchId
      );
      
      if (manager) {
        const managerNode = nodeMap.get(manager.id);
        if (managerNode) {
          managerNode.children.push(nodeMap.get(member.id)!);
        }
      } else if (superAdmins.length > 0) {
        // If no direct manager, report to super admin
        const superAdminNode = nodeMap.get(superAdmins[0].id);
        if (superAdminNode) {
          superAdminNode.children.push(nodeMap.get(member.id)!);
        }
      }
    });
    
    return rootNode;
  }, [users]);

  // Render organization node recursively
  const renderOrgNode = (node: OrgNode, level = 0) => {
    const isRoot = node.user.id === 'root';
    const roleColors = {
      'super-admin': 'bg-purple-100 text-purple-800 border-purple-300',
      'admin': 'bg-blue-100 text-blue-800 border-blue-300',
      'business-owner': 'bg-green-100 text-green-800 border-green-300',
      'staff': 'bg-gray-100 text-gray-800 border-gray-300'
    };

    return (
      <div key={node.user.id} className={`flex flex-col items-center ${level > 0 ? 'mt-8' : ''}`}>
        {/* User card */}
        {!isRoot && (
          <div className={`rounded-lg border p-4 text-center shadow-sm w-48 ${roleColors[node.user.role] || 'bg-gray-100'}`}>
            <div className="font-semibold truncate">{node.user.name}</div>
            <div className="text-xs mt-1 capitalize">{node.user.role.replace('-', ' ')}</div>
            {node.user.position && (
              <div className="text-xs mt-1 text-gray-600">{node.user.position}</div>
            )}
            {node.user.branchId && (
              <div className="text-xs mt-1 text-gray-600">
                {store.branches.find(b => b.id === node.user.branchId)?.name || 'Unknown Branch'}
              </div>
            )}
          </div>
        )}

        {/* Children */}
        {node.children.length > 0 && (
          <div className="flex mt-8">
            <div className="flex justify-center">
              <div className="border-t-2 border-gray-300 w-16"></div>
            </div>
            <div className="flex space-x-8">
              {node.children.map(child => (
                <div key={child.user.id} className="flex flex-col items-center">
                  <div className="border-l-2 border-gray-300 h-8"></div>
                  {renderOrgNode(child, level + 1)}
                </div>
              ))}
            </div>
            <div className="flex justify-center">
              <div className="border-t-2 border-gray-300 w-16"></div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
      {!embedded && (
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Organizational Chart</h2>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Visual representation of the company's organizational structure
          </p>
        </div>
      )}
      
      <div className="overflow-x-auto py-8">
        <div className="flex justify-center min-w-max">
          {renderOrgNode(orgHierarchy)}
        </div>
      </div>
      
      {/* Legend */}
      <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
        <h3 className="font-medium text-slate-900 dark:text-slate-50 mb-3">Legend</h3>
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center">
            <div className="w-4 h-4 bg-purple-100 border border-purple-300 rounded mr-2"></div>
            <span className="text-sm text-slate-600 dark:text-slate-400">Super Admin</span>
          </div>
          <div className="flex items-center">
            <div className="w-4 h-4 bg-blue-100 border border-blue-300 rounded mr-2"></div>
            <span className="text-sm text-slate-600 dark:text-slate-400">Administrator</span>
          </div>
          <div className="flex items-center">
            <div className="w-4 h-4 bg-green-100 border border-green-300 rounded mr-2"></div>
            <span className="text-sm text-slate-600 dark:text-slate-400">Business Owner</span>
          </div>
          <div className="flex items-center">
            <div className="w-4 h-4 bg-gray-100 border border-gray-300 rounded mr-2"></div>
            <span className="text-sm text-slate-600 dark:text-slate-400">Staff</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrganizationalChart;