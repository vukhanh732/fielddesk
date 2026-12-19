from pathlib import Path

import pymupdf

for case in ['open', 'closed']:
    with pymupdf.open(Path('test-results') / f'{case}.pdf') as doc:
        assert len(doc) == 1
        page = doc[0]
        assert (page.rect.width, page.rect.height) == (595, 842)
        text = page.get_text()
        required = [
            'Ava Nguyen', 'DF-1043', 'DF-1042', 'SB-LT-014', 'Sam Park',
            'Inspection: Pending', 'Issued:', 'Returned:', 'SYNTHETIC',
            'Selected membership: Removed', 'Exported', 'UTC',
        ]
        for value in required:
            assert value in text, (case, value)
        assert ('LAPTOP OUTSTANDING' in text) == (case == 'open')
        assert ('Returned: Pending' in text) == (case == 'open')
        if case == 'closed':
            assert 'Open tasks: None' in text
            assert 'Condition: Good' in text
            page.get_pixmap().save('docs/screenshots/report.png')
        else:
            assert 'SB-LT-014 outstanding' in text
            page.get_pixmap().save('test-results/open.png')
        print(f'{case} handover passed A4 and selectable text checks')
