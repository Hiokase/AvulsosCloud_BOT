const { query } = require('../index');

class RichPresence {
    static async getAll(guildId) {
        
        const result = await query(
            `SELECT id, name, type, status, url, is_active, rotation_order, created_at, updated_at 
             FROM rich_presences 
             WHERE guild_id = $1 
             ORDER BY rotation_order ASC, created_at ASC`,
            [guildId]
        );
        
        return result.rows.map(row => this.mapRow(row));
    }

    static async getActive(guildId) {
        
        const result = await query(
            `SELECT id, name, type, status, url, is_active, rotation_order, created_at, updated_at 
             FROM rich_presences 
             WHERE guild_id = $1 AND is_active = true 
             ORDER BY rotation_order ASC, created_at ASC`,
            [guildId]
        );
        
        return result.rows.map(row => this.mapRow(row));
    }

    static async getById(id, guildId) {
        
        const result = await query(
            `SELECT id, name, type, status, url, is_active, rotation_order, created_at, updated_at 
             FROM rich_presences 
             WHERE id = $1 AND guild_id = $2
             LIMIT 1`,
            [id, guildId]
        );
        
        if (!result.rows[0]) {
            return null;
        }
        
        return this.mapRow(result.rows[0]);
    }

    static async create(guildId, data) {
        let { name, type, status, url } = data;
        
        
        if (!name || name.length === 0) {
            throw new Error('Nome da presence é obrigatório');
        }
        
        if (name.length > 100) {
            name = name.substring(0, 100);
        }
        
        if (type && type.length > 20) {
            type = type.substring(0, 20);
        }
        
        if (status && status.length > 20) {
            status = status.substring(0, 20);
        }
        
        if (url && url.length > 200) {
            url = url.substring(0, 200);
        }
        
        
        const maxOrderResult = await query(
            'SELECT MAX(rotation_order) as max_order FROM rich_presences WHERE guild_id = $1',
            [guildId]
        );
        const nextOrder = (maxOrderResult.rows[0]?.max_order || 0) + 1;
        
        const result = await query(
            `INSERT INTO rich_presences (guild_id, name, type, status, url, rotation_order)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [guildId, name, type || 'Playing', status || 'online', url || null, nextOrder]
        );
        
        return this.mapRow(result.rows[0]);
    }

    static async update(id, guildId, data) {
        const updates = [];
        const values = [];
        let paramCount = 1;

        if (data.name !== undefined) {
            updates.push(`name = $${paramCount++}`);
            values.push(data.name);
        }
        if (data.type !== undefined) {
            updates.push(`type = $${paramCount++}`);
            values.push(data.type);
        }
        if (data.status !== undefined) {
            updates.push(`status = $${paramCount++}`);
            values.push(data.status);
        }
        if (data.url !== undefined) {
            updates.push(`url = $${paramCount++}`);
            values.push(data.url);
        }
        if (data.is_active !== undefined) {
            updates.push(`is_active = $${paramCount++}`);
            values.push(data.is_active);
        }
        if (data.rotation_order !== undefined) {
            updates.push(`rotation_order = $${paramCount++}`);
            values.push(data.rotation_order);
        }

        updates.push(`updated_at = NOW()`);
        values.push(id, guildId);

        const result = await query(
            `UPDATE rich_presences 
             SET ${updates.join(', ')}
             WHERE id = $${paramCount} AND guild_id = $${paramCount + 1}
             RETURNING *`,
            values
        );

        if (!result.rows[0]) {
            return null;
        }

        return this.mapRow(result.rows[0]);
    }

    static async delete(id, guildId) {
        const result = await query(
            'DELETE FROM rich_presences WHERE id = $1 AND guild_id = $2 RETURNING *',
            [id, guildId]
        );
        
        return result.rows[0] ? this.mapRow(result.rows[0]) : null;
    }

    static async reorder(guildId, orders) {
        
        for (const { id, rotation_order } of orders) {
            await query(
                'UPDATE rich_presences SET rotation_order = $1 WHERE id = $2 AND guild_id = $3',
                [rotation_order, id, guildId]
            );
        }
        return true;
    }

    static mapRow(row) {
        return {
            id: row.id,
            guildId: row.guild_id,
            name: row.name,
            type: row.type,
            status: row.status,
            url: row.url,
            isActive: row.is_active,
            rotationOrder: row.rotation_order,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }
}

module.exports = RichPresence;

