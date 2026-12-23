<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\AdminScreenNameRepository;
use App\Core\AdminSession;
use App\Core\Config;
use App\Core\Request;
use App\Core\Response;

final class AdminScreenNameController
{
    public function __construct(
        private readonly Config $config,
        private readonly AdminSession $sessions,
        private readonly AdminScreenNameRepository $names,
    ) {
    }

    public function index(Request $request): Response
    {
        $identity = $this->identity($request);
        if ($identity === null) {
            return $this->redirect('/admin/login');
        }

        $participants = $this->names->recent($identity['school_id']);
        $appName = htmlspecialchars($this->config->string('APP_NAME'), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $csrfToken = htmlspecialchars($this->sessions->csrfToken(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $adminScripts = ['/assets/js/admin-screen-names.js'];

        ob_start();
        require SMK_MATCH_ROOT . '/resources/views/pages/admin-screen-names.php';

        return new Response((string) ob_get_clean(), 200, ['Content-Type' => 'text/html; charset=utf-8']);
    }

    public function update(Request $request, string $participantId): Response
    {
        $identity = $this->identity($request);
        if ($identity === null) {
            return $this->redirect('/admin/login');
        }

        $form = $request->formValues();
        $hidden = $form['hidden'] ?? null;
        if (!$this->sessions->verifyCsrf(is_string($form['csrf_token'] ?? null) ? $form['csrf_token'] : null)
            || !in_array($hidden, ['0', '1'], true)) {
            return new Response('Permintaan tidak dapat diproses.', 403, ['Content-Type' => 'text/plain; charset=utf-8']);
        }
        if (preg_match('/\A[1-9][0-9]{0,17}\z/D', $participantId) !== 1
            || !$this->names->setHidden($identity['school_id'], (int) $participantId, $hidden === '1')) {
            return new Response('Not Found', 404, ['Content-Type' => 'text/plain; charset=utf-8']);
        }

        return $this->redirect('/admin/screen-names');
    }

    /** @return array{admin_id: int, school_id: int}|null */
    private function identity(Request $request): ?array
    {
        $this->sessions->start($request->isHttps);

        return $this->sessions->identity();
    }

    private function redirect(string $location): Response
    {
        return new Response('', 302, ['Location' => $location]);
    }
}
