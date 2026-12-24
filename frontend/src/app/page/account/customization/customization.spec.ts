import { TestBed } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { FlaskApi } from '../../../api/flask-api.service';
import { Customization } from './customization';

describe('Customization', () => {
  const api = { post: vi.fn() };

  beforeEach(async () => {
    api.post.mockReset();
    await TestBed.configureTestingModule({
      imports: [Customization],
      providers: [{ provide: FlaskApi, useValue: api }],
    }).compileComponents();
  });

  it('clears fields, colors, and file selections after a successful order', () => {
    api.post.mockReturnValue(of({ pedido: { id: 58 } }));
    const fixture = TestBed.createComponent(Customization);
    fixture.detectChanges();
    const customization = fixture.componentInstance;
    customization.form = {
      tipo: 'Banderola',
      cantidad: 2,
      tela: 'Tela fina',
      medidas: '1,40 por 5,90',
      acabado: 'Bordado',
      descripcion: 'Con escudo',
      usar_color_personalizado: true,
      color_personalizado: '#123456',
    };
    customization.selectedColors = ['#800020', '#c5a253'];
    customization.files = {
      diseno: new File(['diseño'], 'diseno.png', { type: 'image/png' }),
      referencia: new File(['referencia'], 'referencia.png', { type: 'image/png' }),
    };
    fixture.detectChanges();

    const native = fixture.nativeElement as HTMLElement;
    const formRef = fixture.debugElement.query(By.directive(NgForm)).injector.get(NgForm);
    const designInput = native.querySelector('input[name="diseno"]') as HTMLInputElement;
    const referenceInput = native.querySelector('input[name="referencia"]') as HTMLInputElement;
    customization.submit(formRef, designInput, referenceInput);
    fixture.detectChanges();

    expect(customization.form).toEqual({
      tipo: '',
      cantidad: 1,
      tela: '',
      medidas: '',
      acabado: '',
      descripcion: '',
      usar_color_personalizado: false,
      color_personalizado: '#8b5a2b',
    });
    expect(customization.selectedColors).toEqual([]);
    expect(customization.files).toEqual({ diseno: null, referencia: null });
    expect(designInput.value).toBe('');
    expect(referenceInput.value).toBe('');
    expect(customization.successMessage).toContain('#58');
    expect(customization.submitting).toBe(false);
    fixture.destroy();
  });
});
