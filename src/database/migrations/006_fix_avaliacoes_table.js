const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        
        const tableExists = await query(`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'avaliacoes'
            )
        `);

        if (!tableExists.rows[0].exists) {
            
            await query(`
                CREATE TABLE avaliacoes (
                    id SERIAL PRIMARY KEY,
                    user_id VARCHAR(20) NOT NULL UNIQUE,
                    created_at TIMESTAMP DEFAULT NOW()
                )
            `);
            logger.info('Tabela avaliacoes criada com sucesso');
            return;
        }

        
        const columnExists = await query(`
            SELECT EXISTS (
                SELECT FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = 'avaliacoes' 
                AND column_name = 'user_id'
            )
        `);

        if (!columnExists.rows[0].exists) {
            
            
            const rowCount = await query('SELECT COUNT(*) FROM avaliacoes');
            const count = parseInt(rowCount.rows[0].count);

            if (count === 0) {
                
                await query(`
                    ALTER TABLE avaliacoes 
                    ADD COLUMN user_id VARCHAR(20) NOT NULL UNIQUE
                `);
                logger.info('Coluna user_id adicionada à tabela avaliacoes');
            } else {
                
                logger.warning('Tabela avaliacoes possui dados antigos. Recriando tabela...');
                await query('DROP TABLE avaliacoes CASCADE');
                await query(`
                    CREATE TABLE avaliacoes (
                        id SERIAL PRIMARY KEY,
                        user_id VARCHAR(20) NOT NULL UNIQUE,
                        created_at TIMESTAMP DEFAULT NOW()
                    )
                `);
                logger.info('Tabela avaliacoes recriada com estrutura correta');
            }
        }

        
        const createdAtExists = await query(`
            SELECT EXISTS (
                SELECT FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = 'avaliacoes' 
                AND column_name = 'created_at'
            )
        `);

        if (!createdAtExists.rows[0].exists) {
            await query(`
                ALTER TABLE avaliacoes 
                ADD COLUMN created_at TIMESTAMP DEFAULT NOW()
            `);
            logger.info('Coluna created_at adicionada à tabela avaliacoes');
        }

        logger.info('Estrutura da tabela avaliacoes verificada/corrigida com sucesso');
    } catch (error) {
        logger.error(`Erro ao corrigir estrutura da tabela avaliacoes: ${error.message}`);
        throw error;
    }
}

async function down() {
    
    logger.info('Migration de correção - nenhuma ação de rollback necessária');
}

module.exports = { up, down };

