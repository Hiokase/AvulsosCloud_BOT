const { PermissionFlagsBits } = require('discord.js');

function hasPermission(member, permission) {
    return member.permissions.has(permission);
}

function hasRole(member, roleId) {
    return member.roles.cache.has(roleId);
}

function isStaff(member, staffRoleId) {
    return hasRole(member, staffRoleId);
}

module.exports = { hasPermission, hasRole, isStaff };

